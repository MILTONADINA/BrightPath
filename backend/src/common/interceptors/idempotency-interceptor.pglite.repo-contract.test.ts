import { ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import {
  BadRequestException,
  type CallHandler,
  type ExecutionContext,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { defer, lastValueFrom } from 'rxjs';
import { IdempotencyInterceptor } from './idempotency.interceptor';

/*
 * PREFLIGHT G4.3: the shared IdempotencyInterceptor against real PostgreSQL
 * semantics (PGlite in a child process; Jest cannot load PGlite in-process).
 * The idempotency_keys table is built ONLY by the checked-in migrations. The
 * adapter below translates the five Prisma calls the interceptor makes into
 * SQL, so the primary-key reservation, the jsonb-equality compare-and-set and
 * the stored envelope are decided by PostgreSQL. Every IdempotencyInterceptor
 * is a new instance with its own adapter, standing for a separate serverless
 * instance; only the database is shared. This file reads supabase/, so it is a
 * repo-contract test (gate [84]), not a canonical backend spec.
 */

const REPO = resolve(__dirname, '../../../..');
const WORKER = join(
  REPO,
  'supabase/migrations/tests/fixtures/pglite-query-worker.mjs',
);
const MIGRATIONS = [
  '20260529010000_cache_rate_limit.sql',
  '20261110124358_56_api_replay_identity.sql',
].map((f) => readFileSync(join(REPO, 'supabase/migrations', f), 'utf8'));
const PREREQUISITES = `
  CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE service_role NOLOGIN BYPASSRLS;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
`;

jest.setTimeout(120_000);

class PgWorker {
  private readonly child: ChildProcessWithoutNullStreams;
  private next = 0;
  private readonly waiting = new Map<
    number,
    { ok: (r: Row[]) => void; fail: (e: Error) => void }
  >();

  constructor() {
    this.child = spawn(process.execPath, [WORKER], { cwd: REPO });
    createInterface({ input: this.child.stdout }).on('line', (line) => {
      const reply = JSON.parse(line) as {
        id: number;
        rows?: Row[];
        error?: string;
      };
      const waiter = this.waiting.get(reply.id);
      this.waiting.delete(reply.id);
      if (reply.error) waiter?.fail(new Error(reply.error));
      else waiter?.ok(reply.rows ?? []);
    });
  }

  send(
    kind: 'exec' | 'query',
    sql: string,
    params: unknown[] = [],
  ): Promise<Row[]> {
    const id = (this.next += 1);
    return new Promise((ok, fail) => {
      this.waiting.set(id, { ok, fail });
      this.child.stdin.write(`${JSON.stringify({ id, kind, sql, params })}\n`);
    });
  }

  close(): Promise<void> {
    this.child.stdin.end();
    return new Promise((done) => this.child.on('close', () => done()));
  }
}

type Row = Record<string, unknown>;
type Data = {
  key?: string;
  tenant_id?: string | null;
  method?: string;
  path?: string;
  response?: unknown;
  status_code?: number;
  expires_at?: Date;
  retain_until?: Date;
};
type Where = { key: string; response?: { equals: unknown } };

/** The idempotency_keys delegate of PrismaService, executed as SQL. */
function pgIdempotencyStore(
  db: PgWorker,
  faults: { failComplete?: boolean } = {},
) {
  const json = (v: unknown) => JSON.stringify(v);
  const responseMatch = (where: Where, index: number) =>
    where.response?.equals === Prisma.DbNull
      ? 'response IS NULL'
      : `response = $${index}::jsonb`;
  const responseParams = (where: Where) =>
    where.response?.equals === Prisma.DbNull
      ? []
      : [json(where.response?.equals)];
  return {
    idempotency_keys: {
      create: async ({ data }: { data: Data }) => {
        try {
          await db.send(
            'query',
            `INSERT INTO public.idempotency_keys
               (key, tenant_id, method, path, response, status_code, expires_at, retain_until)
             VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8)`,
            [
              data.key,
              data.tenant_id,
              data.method,
              data.path,
              json(data.response),
              data.status_code,
              data.expires_at?.toISOString(),
              data.retain_until?.toISOString(),
            ],
          );
          return {};
        } catch (error) {
          if (
            /duplicate key value violates unique constraint/.test(String(error))
          ) {
            throw Object.assign(new Error('unique'), { code: 'P2002' });
          }
          throw error;
        }
      },
      findFirst: async ({ where }: { where: Where }) => {
        const [row] = await db.send(
          'query',
          'SELECT response, expires_at FROM public.idempotency_keys WHERE key = $1',
          [where.key],
        );
        if (!row) return null;
        return {
          response: row.response,
          expires_at: new Date(String(row.expires_at)),
        };
      },
      deleteMany: async ({ where }: { where: Where }) => {
        const rows = await db.send(
          'query',
          `DELETE FROM public.idempotency_keys WHERE key = $1 AND ${responseMatch(where, 2)} RETURNING key`,
          [where.key, ...responseParams(where)],
        );
        return { count: rows.length };
      },
      updateMany: async ({ where, data }: { where: Where; data: Data }) => {
        const rows = await db.send(
          'query',
          `UPDATE public.idempotency_keys
             SET response = $2::jsonb, status_code = $3, expires_at = $4, retain_until = $5
           WHERE key = $1 AND ${responseMatch(where, 6)} RETURNING key`,
          [
            where.key,
            json(data.response),
            data.status_code,
            data.expires_at?.toISOString(),
            data.retain_until?.toISOString(),
            ...responseParams(where),
          ],
        );
        return { count: rows.length };
      },
      update: async ({ where, data }: { where: Where; data: Data }) => {
        if (faults.failComplete)
          throw new Error('connection reset after commit');
        const rows = await db.send(
          'query',
          `UPDATE public.idempotency_keys
             SET response = $2::jsonb, status_code = $3, expires_at = $4, retain_until = $5
           WHERE key = $1 RETURNING key`,
          [
            where.key,
            json(data.response),
            data.status_code,
            data.expires_at?.toISOString(),
            data.retain_until?.toISOString(),
          ],
        );
        if (rows.length !== 1) throw new Error('Record to update not found');
        return {};
      },
    },
  };
}

const TENANT = '11111111-1111-4111-8111-111111111111';
let keyN = 0;
const freshKey = () => `g43-key-${(keyN += 1)}`;

function context(key: string, body: Row): ExecutionContext {
  const request = {
    method: 'POST',
    path: '/api/v1/finance/settlements',
    headers: { 'idempotency-key': key },
    body,
    query: {},
    params: {},
    user: { tenant_id: TENANT, sub: '88888888-8888-4888-8888-888888888888' },
  };
  const handler = () => undefined;
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => handler,
    getClass: () => class Route {},
  } as never;
}

/** One HTTP attempt on a brand-new interceptor instance. */
function attempt(
  db: PgWorker,
  key: string,
  body: Row,
  effect: () => Promise<unknown>,
  faults?: { failComplete?: boolean },
): Promise<unknown> {
  const interceptor = new IdempotencyInterceptor(
    pgIdempotencyStore(db, faults) as never,
  );
  const next: CallHandler = { handle: () => defer(effect) };
  return lastValueFrom(interceptor.intercept(context(key, body), next));
}

describe('PREFLIGHT G4.3 shared IdempotencyInterceptor on PostgreSQL (PGlite)', () => {
  let db: PgWorker;

  beforeAll(async () => {
    db = new PgWorker();
    await db.send('exec', PREREQUISITES);
    for (const sql of MIGRATIONS) await db.send('exec', sql);
  });

  afterAll(() => db.close());

  it('two concurrent requests with one key produce exactly one effect', async () => {
    const key = freshKey();
    let effects = 0;
    let finish!: () => void;
    const gate = new Promise<void>((done) => (finish = done));
    let entered!: () => void;
    const effectStarted = new Promise<void>((done) => (entered = done));
    const slow = attempt(db, key, { amount: '10.00' }, async () => {
      effects += 1;
      entered();
      await gate;
      return { settlement_id: 'S-1' };
    });
    // The effect runs only after the first instance's reservation is durable
    // in PostgreSQL, so its start is the cause to wait for (the jest timeout
    // bounds the wait).
    await effectStarted;
    await expect(
      attempt(db, key, { amount: '10.00' }, async () => {
        effects += 1;
        return { settlement_id: 'S-2' };
      }),
    ).rejects.toMatchObject({ status: 409 });
    finish();
    await expect(slow).resolves.toEqual({ settlement_id: 'S-1' });
    expect(effects).toBe(1);
  });

  it('same key and same body on a new instance replays the ORIGINAL outcome', async () => {
    const key = freshKey();
    let effects = 0;
    const effect = async () => ({ settlement_id: `S-${(effects += 1)}` });
    const first = await attempt(db, key, { amount: '10.00' }, effect);
    const replay = await attempt(db, key, { amount: '10.00' }, effect);
    expect(replay).toEqual(first);
    expect(effects).toBe(1);
    const [row] = await db.send(
      'query',
      'SELECT status_code FROM public.idempotency_keys WHERE key = $1',
      [`${TENANT}:POST:/api/v1/finance/settlements:${key}`],
    );
    expect(row).toEqual({ status_code: 200 });
  });

  it('same key with a different body is refused and has no effect', async () => {
    const key = freshKey();
    let effects = 0;
    const effect = async () => ({ settlement_id: `S-${(effects += 1)}` });
    await attempt(db, key, { amount: '10.00' }, effect);
    await expect(
      attempt(db, key, { amount: '99.00' }, effect),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(effects).toBe(1);
  });

  it('a response lost after commit keeps the claim, and the retry never repeats the effect', async () => {
    const key = freshKey();
    let effects = 0;
    const effect = async () => ({ settlement_id: `S-${(effects += 1)}` });
    await expect(
      attempt(db, key, { amount: '10.00' }, effect, { failComplete: true }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_COMPLETION_FAILED' },
    });
    await expect(
      attempt(db, key, { amount: '10.00' }, effect),
    ).rejects.toMatchObject({ status: 409 });
    // The lease lapses (e.g. the instance died): the outcome is INDETERMINATE, never re-run.
    await db.send(
      'query',
      "UPDATE public.idempotency_keys SET expires_at = now() - interval '1 minute' WHERE key = $1",
      [`${TENANT}:POST:/api/v1/finance/settlements:${key}`],
    );
    await expect(
      attempt(db, key, { amount: '10.00' }, effect),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_OUTCOME_INDETERMINATE' },
    });
    await expect(
      attempt(db, key, { amount: '10.00' }, effect),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_OUTCOME_INDETERMINATE' },
    });
    expect(effects).toBe(1);
  });

  it('NOT_PROVEN: a rejected request is not replayed verbatim; its retry is refused as INDETERMINATE (deny-by-default)', async () => {
    const key = freshKey();
    let calls = 0;
    const rejecting = async () => {
      calls += 1;
      throw new BadRequestException({
        code: 'FINANCE.SETTLEMENT.REFUSED',
        message: 'refused',
      });
    };
    await expect(
      attempt(db, key, { amount: '10.00' }, rejecting),
    ).rejects.toMatchObject({
      response: { code: 'FINANCE.SETTLEMENT.REFUSED' },
    });
    await expect(
      attempt(db, key, { amount: '10.00' }, rejecting),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_OUTCOME_INDETERMINATE' },
    });
    expect(calls).toBe(1);
  });
});
