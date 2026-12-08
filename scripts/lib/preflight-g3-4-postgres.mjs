// INV-TENANCY-010: real PostgreSQL adapter for the existing G3.4 diagnostic.
// Provider scaffolding is the repository bootstrap, not a provider conformance claim.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { MIGRATION_FILE, SUPABASE_STUB } from './pglite-whole-chain-replay.mjs';

export function validateTarget({ container, url }) {
  const target = new URL(url);
  assert.ok(
    /^bp-job-g34-[0-9a-f-]{36}$/.test(container) &&
      target.protocol === 'postgresql:' &&
      target.hostname === '127.0.0.1' &&
      Number(target.port) > 0 &&
      target.username === 'postgres' &&
      target.pathname === '/bp_g34' &&
      target.search === '' &&
      target.hash === '',
    'refusing non-disposable PostgreSQL target'
  );
  return target;
}

export const adaptResult = (result) => ({ ...result, affectedRows: result.rowCount });

export async function replayPostgresChain(migrationsDir) {
  const container = process.env.G34_POSTGRES_CONTAINER;
  const target = validateTarget({ container, url: process.env.G34_POSTGRES_URL });
  const inspect = JSON.parse(
    execFileSync(
      'docker',
      [
        'inspect',
        '--format',
        '{"image":{{json .Config.Image}},"owner":{{json (index .Config.Labels "com.brightpath.pg-rls")}},"ports":{{json .NetworkSettings.Ports}}}',
        container,
      ],
      { encoding: 'utf8', timeout: 30000 }
    )
  );
  assert.equal(inspect.image, 'postgres:17-alpine');
  assert.equal(inspect.owner, container, 'PG container ownership mismatch');
  assert.deepEqual(inspect.ports['5432/tcp'], [{ HostIp: '127.0.0.1', HostPort: target.port }]);
  const client = new pg.Client({
    host: '127.0.0.1',
    port: Number(target.port),
    database: 'bp_g34',
    user: 'postgres',
    password: decodeURIComponent(target.password),
    ssl: false,
    options: '',
    application_name: 'brightpath-g34-disposable-proof',
    connectionTimeoutMillis: 10000,
    statement_timeout: 120000,
  });
  await client.connect();
  const db = {
    engine: 'postgresql',
    query: async (sql, params) => adaptResult(await client.query(sql, params)),
    exec: (sql) => client.query(sql),
    close: () => client.end(),
    async transaction(action) {
      await client.query('BEGIN');
      try {
        const result = await action(db);
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    },
  };
  try {
    const { rows } = await db.query(
      `SELECT current_setting('server_version_num')::int AS version,
              current_database() AS database, session_user AS owner`
    );
    assert.ok(rows[0].version >= 170000 && rows[0].version < 180000, 'requires PostgreSQL 17');
    assert.equal(rows[0].database, 'bp_g34');
    assert.equal(rows[0].owner, 'postgres');
    const files = readdirSync(migrationsDir)
      .filter((f) => MIGRATION_FILE.test(f))
      .sort();
    assert.ok(files.length >= 705, `whole-chain migration floor: ${files.length}`);
    await db.exec(SUPABASE_STUB);
    for (const file of files) {
      try {
        await db.exec(readFileSync(join(migrationsDir, file), 'utf8'));
      } catch (error) {
        throw new Error(`PG migration ${file}: ${error.message}`, { cause: error });
      }
    }
    console.log(
      `G3.4 PG bootstrap: version=${rows[0].version} migrations=${files.length} replay_failures=0`
    );
    return { db, files, failures: [] };
  } catch (error) {
    await client.end();
    throw error;
  }
}
