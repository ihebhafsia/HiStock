import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createConnection } from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
if (!existsSync(resolve(root, '.env'))) {
  console.error(
    'Create .env from .env.example and configure local database/Redis credentials before setup.',
  );
  process.exit(1);
}
process.loadEnvFile(resolve(root, '.env'));
if (Number(process.versions.node.split('.')[0]) !== 22) {
  console.error('HiStock setup requires Node.js 22.');
  process.exit(1);
}
const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
async function step(label, command, args, cwd = root, timeoutMs = 180000) {
  console.log(`\n[SETUP] ${label}`);
  const code = await new Promise((done, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: process.env,
      stdio: 'inherit',
      windowsHide: true,
      shell: process.platform === 'win32',
    });
    const timer = setTimeout(() => {
      if (process.platform === 'win32' && child.pid) {
        spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true,
        });
      } else {
        child.kill('SIGTERM');
      }
      reject(new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)} seconds`));
    }, timeoutMs);
    child.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once('exit', (exitCode) => {
      clearTimeout(timer);
      done(exitCode);
    });
  });
  if (code !== 0) throw new Error(`${label} failed (exit ${code})`);
}
function listening(number) {
  return new Promise((done) => {
    const socket = createConnection({ host: '127.0.0.1', port: number });
    const finish = (open) => {
      socket.destroy();
      done(open);
    };
    socket.setTimeout(800, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}
try {
  await step('Checking pnpm', pnpm, ['--version']);
  await step('Checking Flutter', 'flutter', ['--version']);
  await step('Installing locked Node dependencies', pnpm, ['install', '--frozen-lockfile']);
  await step(
    'Resolving Flutter dependencies',
    'flutter',
    ['pub', 'get'],
    resolve(root, 'apps/mobile'),
  );
  const postgresPort = Number(process.env.POSTGRES_PORT ?? 5432);
  const redisPort = Number(process.env.REDIS_PORT ?? 6379);
  if (await listening(postgresPort) && await listening(redisPort)) {
    console.log('[SETUP] PostgreSQL and Redis already listen locally; reusing them.');
  } else {
    await step('Checking Docker Compose', 'docker', ['compose', 'version'], root, 15000);
    await step('Validating Docker Compose', 'docker', ['compose', 'config', '--quiet'], root, 15000);
    await step('Starting PostgreSQL and Redis without removing volumes', 'docker', [
      'compose',
      'up',
      '--detach',
      '--wait',
      'postgres',
      'redis',
    ]);
  }
  await step('Generating Prisma client', pnpm, ['--dir', 'apps/api', 'run', 'db:generate']);
  await step('Applying committed migrations (no reset)', pnpm, [
    '--dir',
    'apps/api',
    'run',
    'db:migrate',
  ]);
  console.log('\n[SETUP] Ready. Run pnpm dev from the repository root.');
} catch (error) {
  console.error(`[SETUP] ${error.message}`);
  process.exitCode = 1;
}
