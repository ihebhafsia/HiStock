import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createConnection } from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const mode = process.argv[2] ?? '--all';
if (!['--all', '--android', '--api-only', '--admin-only', '--flutter-only'].includes(mode)) {
  console.error(`Unknown development mode: ${mode}`);
  process.exit(1);
}
if (!existsSync(resolve(root, '.env'))) {
  console.error(
    'Missing .env. Copy .env.example to .env, configure local passwords, then run pnpm setup.',
  );
  process.exit(1);
}
process.loadEnvFile(resolve(root, '.env'));

const isWindows = process.platform === 'win32';
const colors = {
  API: '\x1b[36m',
  ADMIN: '\x1b[35m',
  FLUTTER: '\x1b[32m',
  MAIL: '\x1b[33m',
  DOCKER: '\x1b[34m',
};
const reset = '\x1b[0m';
const children = new Map();
let stopping = false;
const apiPort = port(process.env.PORT ?? '3001', 'PORT');
const adminPort = port(process.env.ADMIN_PORT ?? '3000', 'ADMIN_PORT');
const webPort = port(process.env.FLUTTER_WEB_PORT ?? '3004', 'FLUTTER_WEB_PORT');
const postgresPort = port(process.env.POSTGRES_PORT ?? '5432', 'POSTGRES_PORT');
const redisPort = port(process.env.REDIS_PORT ?? '6379', 'REDIS_PORT');
const apiOrigin = `http://127.0.0.1:${apiPort}`;
const adminOrigin = `http://localhost:${adminPort}`;
const webOrigin = `http://localhost:${webPort}`;
const apiPath = `${apiOrigin}/api/v1`;
const pnpm = isWindows ? 'pnpm.cmd' : 'pnpm';

function port(value, name) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535)
    throw new Error(`${name} must be a valid TCP port`);
  return parsed;
}
function log(name, message) {
  const prefix = colors[name] ? `${colors[name]}[${name}]${reset}` : `[${name}]`;
  console.log(`${prefix} ${message}`);
}
function run(command, args, options = {}) {
  return spawn(command, args, {
    cwd: root,
    env: process.env,
    windowsHide: true,
    shell: isWindows,
    ...options,
  });
}
function terminateTree(child) {
  if (!child.pid) return;
  if (isWindows) {
    spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
      windowsHide: true,
    });
  } else {
    child.kill('SIGTERM');
  }
}
function check(command, args, timeoutMs = 12000) {
  return new Promise((resolveCheck, reject) => {
    const child = run(command, args, { stdio: 'ignore' });
    const timer = setTimeout(() => {
      terminateTree(child);
      reject(new Error(`${command} timed out`));
    }, timeoutMs);
    child.once('error', (error) => {
      clearTimeout(timer);
      reject(new Error(`${command} is unavailable: ${error.message}`));
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      code === 0
        ? resolveCheck()
        : reject(new Error(`${command} ${args.join(' ')} failed (exit ${code})`));
    });
  });
}
function isListening(host, number) {
  return new Promise((done) => {
    const socket = createConnection({ host, port: number });
    const finish = (open) => {
      socket.destroy();
      done(open);
    };
    socket.setTimeout(800, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}
async function occupied(number) {
  return (await isListening('127.0.0.1', number)) || (await isListening('::1', number));
}
async function available(number, label) {
  if (await occupied(number))
    throw new Error(
      `${label} port ${number} is already in use. Stop the other service or set a different port in .env.`,
    );
}
async function until(label, predicate, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (!stopping && Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((done) => setTimeout(done, 700));
  }
  throw new Error(`${label} did not become ready within ${Math.round(timeoutMs / 1000)} seconds`);
}
async function health() {
  try {
    const response = await fetch(`${apiPath}/health`, { signal: AbortSignal.timeout(2000) });
    return response.ok;
  } catch {
    return false;
  }
}
function tagged(child, name) {
  for (const stream of [child.stdout, child.stderr]) {
    let pending = '';
    stream.on('data', (chunk) => {
      pending += chunk.toString();
      const lines = pending.split(/\r?\n/);
      pending = lines.pop() ?? '';
      for (const line of lines) if (line.trim()) log(name, line);
    });
    stream.on('end', () => {
      if (pending.trim()) log(name, pending);
    });
  }
}
function managed(name, command, args, env = {}, cwd = root) {
  const child = run(command, args, {
    cwd,
    env: { ...process.env, ...env },
    stdio: ['inherit', 'pipe', 'pipe'],
  });
  children.set(name, child);
  tagged(child, name);
  child.once('error', (error) => {
    log(name, `Failed to start: ${error.message}`);
    void shutdown(1);
  });
  child.once('exit', (code, signal) => {
    children.delete(name);
    if (!stopping) {
      log(name, `Stopped unexpectedly (${signal ?? `exit ${code}`}).`);
      void shutdown(code ?? 1);
    }
  });
  return child;
}
async function shutdown(code) {
  if (stopping) return;
  stopping = true;
  log('DEV', 'Stopping managed applications; PostgreSQL and Redis volumes are preserved.');
  const tasks = [...children.values()].map(
    (child) =>
      new Promise((done) => {
        if (!child.pid) return done();
        if (isWindows) {
          const killer = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {
            stdio: 'ignore',
            windowsHide: true,
          });
          killer.once('error', done);
          killer.once('exit', done);
        } else {
          child.kill('SIGTERM');
          const timer = setTimeout(() => child.kill('SIGKILL'), 4000);
          child.once('exit', () => {
            clearTimeout(timer);
            done();
          });
        }
      }),
  );
  await Promise.race([Promise.all(tasks), new Promise((done) => setTimeout(done, 6000))]);
  process.exit(code);
}
process.on('SIGINT', () => void shutdown(0));
process.on('SIGTERM', () => void shutdown(0));

async function ensureInfrastructure() {
  const existing = (await occupied(postgresPort)) && (await occupied(redisPort));
  if (existing) {
    log(
      'DOCKER',
      `PostgreSQL :${postgresPort} and Redis :${redisPort} already listen; reusing them. API readiness will verify connectivity.`,
    );
    return;
  }
  log(
    'DOCKER',
    'Starting PostgreSQL and Redis with Docker Compose; existing volumes will not be removed.',
  );
  await check('docker', ['compose', 'version']);
  await check('docker', ['compose', 'config', '--quiet']);
  await check('docker', ['compose', 'up', '--detach', '--wait', 'postgres', 'redis'], 180000);
  await until(
    'PostgreSQL and Redis',
    async () => (await occupied(postgresPort)) && (await occupied(redisPort)),
    15000,
  );
}
async function flutterDevice(android) {
  const output = await new Promise((done, reject) => {
    const child = run('flutter', ['devices', '--machine'], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    const timer = setTimeout(() => {
      terminateTree(child);
      reject(new Error('flutter devices timed out'));
    }, 30000);
    child.stdout.on('data', (chunk) => (stdout += chunk));
    child.once('error', (error) => { clearTimeout(timer); reject(error); });
    child.once('exit', (code) => {
      clearTimeout(timer);
      code === 0 ? done(stdout) : reject(new Error('flutter devices failed'));
    });
  });
  const devices = JSON.parse(output);
  const device = devices.find((item) =>
    android ? item.emulator && String(item.id).startsWith('emulator-') : item.id === 'chrome',
  );
  if (!device)
    throw new Error(
      android
        ? 'No Android emulator is running. Start one in Android Studio and retry pnpm dev:android.'
        : 'Chrome is unavailable to Flutter. Install Chrome and verify `flutter devices`.',
    );
  return device.id;
}

async function main() {
  log('DEV', 'Checking Node, pnpm, Flutter, configuration, and ports...');
  if (Number(process.versions.node.split('.')[0]) !== 22)
    throw new Error('Node.js 22 is required by this repository.');
  await check(pnpm, ['--version']);
  if (mode !== '--api-only' && mode !== '--admin-only')
    await check('flutter', ['--version'], 30000);
  const runApi = mode === '--all' || mode === '--android' || mode === '--api-only';
  const runAdmin = mode === '--all' || mode === '--android' || mode === '--admin-only';
  const runFlutter = mode === '--all' || mode === '--android' || mode === '--flutter-only';
  const android = mode === '--android';
  if (new Set([apiPort, adminPort, ...(android ? [] : [webPort])]).size !== (android ? 2 : 3))
    throw new Error('PORT, ADMIN_PORT, and FLUTTER_WEB_PORT must use distinct ports.');
  if (runFlutter && !existsSync(resolve(root, 'apps/mobile/web')) && !android)
    throw new Error('Flutter web runner is missing; generate it before starting Chrome.');
  if (runApi) await available(apiPort, 'API');
  if (runAdmin) await available(adminPort, 'Admin');
  if (runFlutter && !android) await available(webPort, 'Flutter web');
  const device = runFlutter ? await flutterDevice(android) : null;
  if (runApi) await ensureInfrastructure();
  const apiEnv = {
    PORT: String(apiPort),
    APP_PUBLIC_URL: adminOrigin,
    CORS_ORIGINS: [
      ...new Set([
        ...(process.env.CORS_ORIGINS ?? '')
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean),
        adminOrigin,
        webOrigin,
      ]),
    ].join(','),
  };
  if (runApi) managed('API', pnpm, ['--dir', 'apps/api', 'run', 'dev'], apiEnv);
  if (runApi) await until('API readiness', health, 90000);
  else if ((runAdmin || runFlutter) && !(await health()))
    throw new Error(`API is not ready at ${apiPath}/health. Start it first with pnpm dev:api.`);
  if (runApi && ['127.0.0.1', 'localhost', '::1'].includes(process.env.SMTP_HOST ?? '127.0.0.1')) {
    const smtpPort = port(process.env.SMTP_PORT ?? '1025', 'SMTP_PORT');
    if (await occupied(smtpPort))
      log(
        'MAIL',
        `SMTP port ${smtpPort} is already in use; reusing the existing local mail service.`,
      );
    else
      managed('MAIL', pnpm, ['--dir', 'apps/api', 'run', 'dev:mail'], {
        LOCAL_MAIL_SMTP_PORT: String(smtpPort),
      });
  }
  if (runAdmin)
    managed(
      'ADMIN',
      pnpm,
      ['--dir', 'apps/admin', 'exec', 'next', 'dev', '--port', String(adminPort)],
      { API_ORIGIN: apiOrigin },
    );
  if (runAdmin) await until('Admin', () => occupied(adminPort), 60000);
  if (runFlutter) {
    const baseUrl = android
      ? `http://10.0.2.2:${apiPort}/api/v1`
      : `http://localhost:${apiPort}/api/v1`;
    const args = ['run', '-d', device, `--dart-define=HISTOCK_API_BASE_URL=${baseUrl}`];
    if (!android) args.push('--web-port', String(webPort));
    managed('FLUTTER', 'flutter', args, {}, resolve(root, 'apps/mobile'));
    if (!android) await until('Flutter web', () => occupied(webPort), 120000);
  }
  log(
    'DEV',
    `API: ${apiPath} | Admin: ${runAdmin ? adminOrigin : '(not started)'} | Flutter: ${runFlutter ? (android ? `Android emulator (${device})` : webOrigin) : '(not started)'}`,
  );
  log('DEV', 'Press Ctrl+C to stop managed applications. Docker data volumes remain intact.');
}

main().catch((error) => {
  log('DEV', `Startup failed: ${error.message}`);
  void shutdown(1);
});
