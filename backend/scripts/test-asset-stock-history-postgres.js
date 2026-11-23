#!/usr/bin/env node
/** Bounded, disposable real-Postgres FR-017 proof. No application env or shared
 * Supabase stack. The container has no host mounts and is removed in finally.
 */
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { Pool } = require('pg');

const backend = path.resolve(__dirname, '..');
const name = `bp-asset-history-${randomUUID()}`;
const database = 'brightpath_asset_history_proof';
function docker(args) {
  const result = spawnSync('docker', args, { encoding: 'utf8' });
  if (result.status !== 0)
    throw new Error(result.stderr || result.error?.message);
  return result.stdout.trim();
}
async function main() {
  docker(['info', '--format', '{{.ServerVersion}}']);
  let created = false;
  let pool;
  try {
    docker([
      'create',
      '--name',
      name,
      '--publish',
      '127.0.0.1::5432',
      '--env',
      'POSTGRES_HOST_AUTH_METHOD=trust',
      '--env',
      `POSTGRES_DB=${database}`,
      'postgres:17-alpine',
    ]);
    created = true;
    docker(['start', name]);
    const port = docker(['port', name, '5432/tcp']).split(':').pop();
    const url = `postgresql://postgres@127.0.0.1:${port}/${database}`;
    pool = new Pool({
      connectionString: url,
      max: 1,
      connectionTimeoutMillis: 1000,
    });
    let ready = false;
    for (let attempt = 0; attempt < 60; attempt += 1) {
      try {
        await pool.query('SELECT 1');
        ready = true;
        break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }
    if (!ready) throw new Error('Owned PostgreSQL did not become ready');
    const result = spawnSync(
      process.execPath,
      [
        path.join(backend, 'node_modules/jest/bin/jest.js'),
        '--runTestsByPath',
        'src/assets/asset-stock-history.postgres.integration.spec.ts',
        '--maxWorkers=3',
        '--colors=false',
        '--verbose',
      ],
      {
        cwd: backend,
        stdio: 'inherit',
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          TMPDIR: process.env.TMPDIR,
          BP_ASSET_HISTORY_POSTGRES_URL: url,
          MIGRATIONS_DIR: path.resolve(backend, '../supabase/migrations'),
        },
      },
    );
    if (result.status !== 0)
      throw new Error(`FR-017 Jest failed with exit ${result.status}`);
    console.log(
      'PASS: FR-017 real PostgreSQL append-only, client grants, RLS and reservation CAS proof',
    );
  } finally {
    await pool?.end();
    if (created) docker(['rm', '--force', '--volumes', name]);
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
