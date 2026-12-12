import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { prismaSqlDouble } from '../testing/prisma-sql.spec-helper';

/**
 * Jest cannot load PGlite's WASM module. This owned child runs the unmodified
 * production limiter SQL on an in-memory PostgreSQL engine, with no sockets,
 * persistent files, migrations or application environment. Statements serialize
 * on one connection: this proves interleaving, not multi-connection locking.
 */
const WORKER = `
import { PGlite } from '@electric-sql/pglite';
const db = new PGlite();
let queue = db.exec(\`
  CREATE TABLE public.rate_limit (
    identifier text NOT NULL, window_start bigint NOT NULL,
    count integer NOT NULL, expires_at timestamptz NOT NULL,
    PRIMARY KEY (identifier, window_start)
  )
\`);
process.on('message', (message) => {
  queue = queue.then(async () => {
    if (message.close) {
      await db.close();
      process.disconnect();
      return;
    }
    try {
      const result = await db.query(message.text, message.values);
      process.send({ id: message.id, rows: result.rows });
    } catch (error) {
      process.send({ id: message.id, error: String(error.message) });
    }
  });
});
`;

export function sec104Postgres() {
  const child = spawn(process.execPath, ['--input-type=module', '-e', WORKER], {
    cwd: resolve(__dirname, '../../../..'),
    env: {},
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  });
  let sequence = 0;
  const pending = new Map<
    number,
    { resolve: (rows: unknown[]) => void; reject: (error: Error) => void }
  >();
  const fail = (error: Error) => {
    for (const request of pending.values()) request.reject(error);
    pending.clear();
  };
  child.on('error', fail);
  child.on('exit', (code) => {
    if (pending.size) fail(new Error(`SEC104 PostgreSQL child exited ${code}`));
  });
  child.on('message', (message: unknown) => {
    if (
      !message ||
      typeof message !== 'object' ||
      !('id' in message) ||
      typeof message.id !== 'number'
    ) {
      fail(new Error('Invalid SEC104 PostgreSQL reply'));
      return;
    }
    const request = pending.get(message.id);
    if (!request) return;
    pending.delete(message.id);
    if ('error' in message) request.reject(new Error(String(message.error)));
    else if ('rows' in message && Array.isArray(message.rows))
      request.resolve(message.rows);
    else request.reject(new Error('Missing SEC104 PostgreSQL rows'));
  });
  function query(text: string, values: readonly unknown[] = []) {
    return new Promise<unknown[]>((resolveRows, reject) => {
      const id = ++sequence;
      pending.set(id, { resolve: resolveRows, reject });
      child.send({ id, text, values }, (error) => {
        if (error) {
          pending.delete(id);
          reject(error);
        }
      });
    });
  }
  // Only SQL transport is replaced. The production guard, key generator,
  // storage, increment statement and PostgreSQL verdict all execute for real.
  // The unrelated fire-and-forget retention reaper is outside this fixture.
  return {
    prisma: () => prismaSqlDouble((sql) => query(sql.text, sql.values)),
    query,
    async close() {
      const exited = once(child, 'exit');
      child.send({ close: true });
      await exited;
    },
  };
}
