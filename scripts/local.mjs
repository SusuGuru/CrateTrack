import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'package.json'));
const guided = process.argv.includes('--guided-demo');
const local = guided ? join(root, '.local', 'guided-demo') : join(root, '.local');
const cluster = join(local, 'postgres');
const pin = join(local, 'database-password');
const demoAccess = join(local, 'demo-access.txt');
const postgresPort = guided ? '55433' : process.env.CRATETRACK_PG_PORT || '55432';
const apiPort = guided ? '3101' : process.env.CRATETRACK_API_PORT || '3001';
const webPort = guided ? '3100' : process.env.CRATETRACK_WEB_PORT || '3000';
const win = process.platform === 'win32';
const existingWindowsBin = ['E:/PostgreSQL/data/bin', 'C:/Program Files/PostgreSQL/18/bin', 'C:/Program Files/PostgreSQL/17/bin']
  .find(path => existsSync(join(path, 'initdb.exe')));
const pg = name => {
  const dir = process.env.CRATETRACK_PG_BIN || existingWindowsBin;
  return dir ? join(dir, name + (win ? '.exe' : '')) : name;
};

function check(binary, args, options = {}) {
  const result = spawnSync(binary, args, { cwd: root, stdio: 'inherit', windowsHide: true, ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(binary + ' exited with code ' + result.status);
}

function secret(path) {
  if (!existsSync(path)) writeFileSync(path, randomBytes(18).toString('hex') + '\n', { mode: 0o600 });
  return readFileSync(path, 'utf8').trim();
}

mkdirSync(local, { recursive: true });
const password = secret(pin);
const demo = secret(demoAccess);
const env = { ...process.env,
  DATABASE_URL: 'postgresql://cratetrack_local:' + password + '@127.0.0.1:' + postgresPort + '/postgres',
  CRATETRACK_ORIGIN: 'http://localhost:' + webPort,
  CRATETRACK_API_PORT: apiPort,
  CRATETRACK_LOCAL_DEMO: '1',
  CRATETRACK_DEMO_PASSWORD: demo,
  CRATETRACK_GUIDED_DEMO: guided ? '1' : '0',
  PRISMA_HIDE_UPDATE_MESSAGE: '1',
  NEXT_TELEMETRY_DISABLED: '1',
};
if (guided) {
  env.CRATETRACK_ENABLE_STOCK_REVIEW = '0';
  env.CRATETRACK_SECURE_COOKIE = '0';
}

function isRunning() {
  return spawnSync(pg('pg_ctl'), ['status', '-D', cluster], { windowsHide: true, stdio: 'ignore' }).status === 0;
}
if (process.argv.includes('--stop-db')) {
  if (isRunning()) check(pg('pg_ctl'), ['stop', '-D', cluster, '-m', 'fast', '-w']);
  process.exit(0);
}
if (!existsSync(join(cluster, 'PG_VERSION'))) {
  check(pg('initdb'), ['-D', cluster, '-U', 'cratetrack_local', '--auth=scram-sha-256', '--pwfile=' + pin, '--encoding=UTF8', '--no-locale']);
}
if (!isRunning()) check(pg('pg_ctl'), ['start', '-D', cluster, '-l', join(local, 'postgres.log'), '-o', '-h 127.0.0.1 -p ' + postgresPort, '-w']);

if (process.argv.includes('--db-only')) process.exit(0);

const prisma = require.resolve('prisma/build/index.js');
const schema = join(root, 'apps', 'api', 'prisma', 'schema.prisma');
if (process.argv.includes('--migrate-only')) {
  check(process.execPath, [prisma, 'migrate', 'deploy', '--schema', schema], { env });
  process.exit(0);
}
check(process.execPath, [prisma, 'generate', '--schema', schema], { env });
check(process.execPath, [prisma, 'migrate', 'deploy', '--schema', schema], { env });
const api = join(root, 'apps', 'api');
const web = join(root, 'apps', 'web');
const apiOutput = guided ? join(local, 'api') : join(api, 'dist');
check(process.execPath, [require.resolve('typescript/bin/tsc'), '-p', join(api, 'tsconfig.json'), '--outDir', apiOutput], { env });
check(process.execPath, [join(apiOutput, 'seed.js')], { env });
if (process.argv.includes('--api-only')) {
  check(process.execPath, [join(apiOutput, 'main.js')], { env, cwd: api });
  process.exit(0);
}
const next = require.resolve('next/dist/bin/next');
const dev = process.argv.includes('--dev');
if (!dev && !process.argv.includes('--skip-build')) check(process.execPath, [next, 'build'], { env, cwd: web });

const children = [
  spawn(process.execPath, [join(apiOutput, 'main.js')], { cwd: api, env, stdio: 'inherit', windowsHide: true }),
  spawn(process.execPath, [next, dev ? 'dev' : 'start', '-H', '127.0.0.1', '-p', webPort], { cwd: web, env, stdio: 'inherit', windowsHide: true }),
];
console.log('CrateTrack DEMO ONLY: http://localhost:' + webPort + (guided ? '/demo' : ''));
if (!guided) console.log('Fictional account passwords are in .local/demo-access.txt.');
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
for (const child of children) child.on('exit', code => { if (!stopping) stop(code ?? 1); });
