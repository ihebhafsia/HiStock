const { randomBytes } = require('node:crypto');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { Client } = require('pg');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });

const root = path.resolve(__dirname, '../../..');
const databaseName = `histock_phase8_test_${randomBytes(5).toString('hex')}`;
const source = new URL(process.env.DATABASE_URL);
const adminUrl = new URL(source);
adminUrl.pathname = '/postgres';
const testUrl = new URL(source);
testUrl.pathname = `/${databaseName}`;

function run(args) {
  const executable = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
  const result = spawnSync(executable, args, {
    cwd: root,
    env: { ...process.env, DATABASE_URL: testUrl.toString() },
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${args.join(' ')} exited with ${result.status}`);
}

(async () => {
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  let created = false;
  try {
    await admin.query(`CREATE DATABASE "${databaseName}"`);
    created = true;
    run(['--dir', 'apps/api', 'run', 'db:migrate']);
    run(['--dir', 'apps/api', 'exec', 'jest', '--config', 'test/jest-e2e.json', '--runInBand', 'test/purchases.e2e-spec.ts']);
  } finally {
    if (created) await admin.query(`DROP DATABASE "${databaseName}" WITH (FORCE)`);
    await admin.end();
  }
})().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
