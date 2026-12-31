import { ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { PlatformPerformanceService } from './platform-performance.service';
import { RequestTelemetryRecorder } from './request-telemetry.recorder';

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
    'supabase/migrations/20261230010400_platform_request_telemetry.sql',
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
      $executeRaw: (sql: Prisma.Sql) =>
        pg.send('query', sql.text, sql.values).then(() => 1),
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
