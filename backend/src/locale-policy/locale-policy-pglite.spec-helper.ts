import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { Pool } from 'pg';

type Ready = { port: number; files: number; failures: unknown[] };

/** The real Prisma client over the whole migration chain in PGlite. */
export async function startLifecycleDatabase() {
  const child = spawn(process.execPath, [
    join(__dirname, 'locale-policy-pglite.server.mjs'),
  ]);
  const ready = await new Promise<Ready>((resolve, reject) => {
    let errors = '';
    child.stderr.on('data', (c) => (errors += String(c)));
    child.on('exit', () => reject(new Error(errors)));
    createInterface({ input: child.stdout }).once('line', (line) =>
      resolve(JSON.parse(line) as Ready),
    );
  });
  const pool = new Pool({
    host: '127.0.0.1',
    port: ready.port,
    user: 'postgres',
    database: 'postgres',
    ssl: false,
    max: 1,
  });
  const prisma = new PrismaClient({
    adapter: new PrismaPg(pool, { schema: 'public' }),
  });

  /** Inserts a row, filling every other required column with a placeholder. */
  async function fill(
    table: string,
    values: Record<string, unknown>,
    schema = 'public',
  ) {
    const { rows } = await pool.query<{
      column_name: string;
      data_type: string;
    }>(
      `SELECT column_name, data_type FROM information_schema.columns
        WHERE table_schema = $2 AND table_name = $1 AND is_nullable = 'NO'
          AND column_default IS NULL AND is_generated = 'NEVER'`,
      [table, schema],
    );
    const row: Record<string, unknown> = { ...values };
    for (const { column_name: name, data_type: type } of rows) {
      if (name in row) continue;
      row[name] =
        type === 'uuid'
          ? randomUUID()
          : type.startsWith('timestamp') || type === 'date'
            ? new Date().toISOString()
            : type === 'boolean'
              ? false
              : ['integer', 'smallint', 'bigint', 'numeric'].includes(type)
                ? 1
                : type.startsWith('json') || type === 'ARRAY'
                  ? '{}'
                  : 'x';
    }
    const keys = Object.keys(row);
    await pool.query(
      `INSERT INTO ${schema}.${table} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})`,
      keys.map((k) => row[k]),
    );
  }

  // A refusal is caught inside the database and returned as its message.
  await pool.query(`CREATE FUNCTION public.bp_test_refusal(statement text) RETURNS text
    LANGUAGE plpgsql AS $$ BEGIN EXECUTE statement; RETURN 'accepted';
    EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$`);

  return {
    prisma,
    refusal: async (statement: string) =>
      (
        await pool.query<{ message: string }>(
          'SELECT public.bp_test_refusal($1) AS message',
          [statement],
        )
      ).rows[0].message,
    /** One wire connection, for a test that reads the protocol itself. */
    connect: () => pool.connect(),
    files: ready.files,
    failures: ready.failures,
    sql: async (text: string, params: unknown[] = []) =>
      (await pool.query<Record<string, unknown>>(text, params)).rows,
    /** A tenant with one school; unrelated seed triggers are skipped for these two rows. */
    async seedSchool(tenantId = randomUUID()) {
      const organizationId = randomUUID();
      await pool.query('SET session_replication_role = replica');
      const found = await pool.query(
        'SELECT 1 FROM public.tenants WHERE id = $1',
        [tenantId],
      );
      if (!found.rows.length)
        await fill('tenants', { id: tenantId, slug: `t-${tenantId}` });
      await fill('organizations', {
        id: organizationId,
        tenant_id: tenantId,
        type: 'school',
      });
      await pool.query('SET session_replication_role = DEFAULT');
      return { tenantId, organizationId };
    },
    /** The rows an audit fact's actor must reference. */
    async seedPeople(ids: string[]) {
      const [target] = (
        await pool.query<{ schema: string; name: string }>(
          `SELECT n.nspname AS schema, c.relname AS name
             FROM pg_constraint k
             JOIN pg_class c ON c.oid = k.confrelid
             JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE k.conname = 'audit_logs_user_id_fkey'`,
        )
      ).rows;
      await pool.query('SET session_replication_role = replica');
      for (const id of ids)
        await fill(
          target.name,
          { id, email: `${id}@example.invalid` },
          target.schema,
        );
      await pool.query('SET session_replication_role = DEFAULT');
    },
    async stop() {
      await prisma.$disconnect();
      await pool.end();
      child.stdin.end();
      await new Promise((done) => child.on('close', done));
    },
  };
}

export type LifecycleDatabase = Awaited<
  ReturnType<typeof startLifecycleDatabase>
>;
