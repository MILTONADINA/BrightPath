import { ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { PlatformPerformanceService } from './platform-performance.service';
import { RequestTelemetryRecorder } from './request-telemetry.recorder';
import { RequestTelemetryRetention } from './request-telemetry.retention';

/*
 * AC-J056-1/2 against real PostgreSQL semantics (PGlite in a child process).
 * The table is built only by the checked-in migration. Each recorder and each
 * reader is a new object with its own adapter, standing for a separate
 * serverless instance; only the database is shared.
 */
const REPO = resolve(__dirname, '../../..');
const WORKER = join(
  REPO,
  'supabase/migrations/tests/fixtures/pglite-query-worker.mjs',
);
const MIGRATION = readFileSync(
  join(
    REPO,
    'supabase/migrations/20270101000100_platform_request_telemetry.sql',
  ),
  'utf8',
);
const TENANT_A = '10000000-0000-4000-8000-000000000001';
const TENANT_B = '10000000-0000-4000-8000-000000000002';
const PREREQUISITES = `
  CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE service_role NOLOGIN BYPASSRLS;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  INSERT INTO public.tenants VALUES ('${TENANT_A}'), ('${TENANT_B}');
`;

jest.setTimeout(120_000);

type Row = Record<string, unknown>;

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
    params: readonly unknown[] = [],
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

describe('J056 platform request telemetry store', () => {
  let pg: PgWorker;
  const instance = () =>
    ({
      // The worker answers rows, not a count: a DELETE returns one per row.
      $executeRaw: (sql: Prisma.Sql) =>
        pg
          .send(
            'query',
            /^\s*DELETE/.test(sql.text) ? `${sql.text} RETURNING 1` : sql.text,
            sql.values,
          )
          .then((rows) => rows.length),
      $queryRaw: (sql: Prisma.Sql) => pg.send('query', sql.text, sql.values),
    }) as Pick<PrismaService, '$executeRaw' | '$queryRaw'> as PrismaService;
  const NOW = new Date('2026-12-31T12:30:00Z');
  const sample = (over: Partial<Parameters<Recorder['record']>[0]> = {}) => ({
    tenantId: TENANT_A,
    method: 'GET',
    route: '/api/v1/students/:id',
    status: 200,
    latencyMs: 10,
    at: NOW,
    ...over,
  });
  type Recorder = RequestTelemetryRecorder;
  const read = () => new PlatformPerformanceService(instance()).read(NOW);

  beforeAll(async () => {
    pg = new PgWorker();
    await pg.send('exec', PREREQUISITES);
    await pg.send('exec', MIGRATION);
  });
  afterAll(async () => pg.close());
  beforeEach(async () => {
    await pg.send('exec', 'TRUNCATE public.platform_request_telemetry');
  });

  it('adds what separate instances wrote and reads it through a fresh one', async () => {
    const first = new RequestTelemetryRecorder(instance());
    const second = new RequestTelemetryRecorder(instance());
    await Promise.all([
      first.record(sample({ latencyMs: 10 })),
      second.record(sample({ latencyMs: 30 })),
      second.record(sample({ tenantId: TENANT_B, status: 500, latencyMs: 50 })),
      first.record(sample({ status: 404, latencyMs: 10 })),
    ]);
    await expect(read()).resolves.toEqual({
      window_hours: 24,
      request_count: 4,
      error_count: 1,
      average_latency_ms: 25,
      hourly: [
        {
          hour: '2026-12-31T12:00:00.000Z',
          request_count: 4,
          error_count: 1,
          average_latency_ms: 25,
        },
      ],
      endpoints: [
        {
          method: 'GET',
          route: '/api/v1/students/:id',
          request_count: 4,
          error_count: 1,
          average_latency_ms: 25,
          max_latency_ms: 50,
        },
      ],
      endpoints_truncated: false,
    });
  });

  it('leaves out rows older than the window and reports no sample as null', async () => {
    const recorder = new RequestTelemetryRecorder(instance());
    await recorder.record(sample({ at: new Date('2026-12-30T12:59:00Z') }));
    await expect(read()).resolves.toEqual({
      window_hours: 24,
      request_count: 0,
      error_count: 0,
      average_latency_ms: null,
      hourly: [],
      endpoints: [],
      endpoints_truncated: false,
    });
  });

  it('answers at most 100 routes and says when there are more', async () => {
    const recorder = new RequestTelemetryRecorder(instance());
    for (let n = 0; n < 101; n += 1)
      await recorder.record(sample({ route: `/api/v1/r${n}` }));
    const page = await read();
    expect(page.endpoints).toHaveLength(100);
    expect(page.endpoints_truncated).toBe(true);
  });

  const DAY = 86_400_000;
  const aged = (days: number, extraMs = 0) =>
    new Date(NOW.getTime() - days * DAY - extraMs);
  const seed = (tenantId: string, at: Date, rows: number) =>
    pg.send(
      'query',
      `INSERT INTO public.platform_request_telemetry
       SELECT $1::uuid, $2::timestamptz, 'GET', '/r' || n, 1, 0, 1, 1
       FROM generate_series(1, $3::int) AS n`,
      [tenantId, at.toISOString(), rows],
    );
  const kept = async () =>
    (
      await pg.send(
        'query',
        `SELECT bucket_start FROM public.platform_request_telemetry
         ORDER BY bucket_start`,
      )
    ).map((row) => new Date(row.bucket_start as string).toISOString());
  const retention = () => new RequestTelemetryRetention(instance());

  it('AC-J056-7 removes rows of every tenant older than 90 days and no other', async () => {
    await seed(TENANT_A, aged(91), 1);
    await seed(TENANT_B, aged(90, 1), 1);
    await seed(TENANT_A, aged(90), 1);
    await seed(TENANT_B, aged(89), 1);
    await expect(retention().purge(NOW)).resolves.toEqual({
      deleted: 2,
      backlog: false,
    });
    await expect(kept()).resolves.toEqual([
      aged(90).toISOString(),
      aged(89).toISOString(),
    ]);
    await expect(retention().purge(NOW)).resolves.toEqual({
      deleted: 0,
      backlog: false,
    });
  });

  it('AC-J056-7 removes in batches, stops at the batch cap and says what is left', async () => {
    await seed(TENANT_A, aged(100), 25);
    const service = retention();
    const limits = { batchSize: 10, maxBatches: 2 };
    await expect(service.purge(NOW, limits)).resolves.toEqual({
      deleted: 20,
      backlog: true,
    });
    await expect(service.purge(NOW, limits)).resolves.toEqual({
      deleted: 5,
      backlog: false,
    });
  });

  it('AC-J056-7 starts no batch after its time budget', async () => {
    await seed(TENANT_A, aged(100), 25);
    let ticks = 0;
    const clock = () => (ticks += 6_000);
    await expect(
      retention().purge(NOW, { batchSize: 10, clock }),
    ).resolves.toEqual({ deleted: 10, backlog: true });
  });

  it('AC-J056-7 a failed removal is answered, never thrown', async () => {
    const broken = {
      $executeRaw: () => Promise.reject(new Error('down')),
    } as unknown as PrismaService;
    await expect(
      new RequestTelemetryRetention(broken).purge(NOW),
    ).resolves.toEqual({ deleted: 0, backlog: true });
  });

  it('denies the client roles the table', async () => {
    await expect(pg.send('exec', 'SET ROLE authenticated')).resolves.toEqual(
      [],
    );
    await expect(
      pg.send('query', 'SELECT 1 FROM public.platform_request_telemetry'),
    ).rejects.toThrow(/permission denied/);
    await pg.send('exec', 'RESET ROLE');
  });
});
