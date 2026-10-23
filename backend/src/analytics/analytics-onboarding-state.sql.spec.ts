import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';
import { AnalyticsOnboardingStateService } from './analytics-onboarding-state.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '22222222-2222-4222-8222-222222222222';
const USER = '33333333-3333-4333-8333-333333333333';
const CORR = (n: number) => `6f1c2a52-3b0e-4c7d-9f55-0b6d1c0a9e0${n}`;

type Row = Record<string, unknown>;

// pglite is ESM-only and jest's VM cannot import it without
// --experimental-vm-modules, so it runs in a child process spoken to over
// JSON lines. Every query is the service's real SQL, executed by PostgreSQL.
const WORKER = `
import { PGlite } from '@electric-sql/pglite';
import { createInterface } from 'node:readline';
const db = new PGlite();
for await (const line of createInterface({ input: process.stdin })) {
  const m = JSON.parse(line);
  try {
    const rows = m.exec ? (await db.exec(m.exec), []) : (await db.query(m.sql, m.values)).rows;
    process.stdout.write(JSON.stringify({ id: m.id, rows }) + '\\n');
  } catch (e) {
    process.stdout.write(JSON.stringify({ id: m.id, error: String(e.message) }) + '\\n');
  }
}`;

class PgWorker {
  private readonly child: ChildProcessWithoutNullStreams;
  private readonly pending = new Map<
    number,
    { ok: (rows: Row[]) => void; fail: (e: Error) => void }
  >();
  private seq = 0;

  constructor() {
    this.child = spawn(
      process.execPath,
      ['--input-type=module', '-e', WORKER],
      { cwd: __dirname },
    );
    createInterface({ input: this.child.stdout }).on('line', (line) => {
      const m = JSON.parse(line) as {
        id: number;
        rows?: Row[];
        error?: string;
      };
      const p = this.pending.get(m.id);
      this.pending.delete(m.id);
      if (m.error) p?.fail(new Error(m.error));
      else p?.ok(m.rows ?? []);
    });
  }

  private send(msg: Record<string, unknown>): Promise<Row[]> {
    this.seq += 1;
    const id = this.seq;
    return new Promise((ok, fail) => {
      this.pending.set(id, { ok, fail });
      this.child.stdin.write(JSON.stringify({ id, ...msg }) + '\n');
    });
  }

  exec(sql: string) {
    return this.send({ exec: sql });
  }
  query(sql: string, values: unknown[] = []) {
    return this.send({ sql, values });
  }
  close() {
    this.child.kill();
  }
}

/** Runs the service's real SQL against an in-process PostgreSQL (pglite). */
jest.setTimeout(120_000);

describe('AnalyticsOnboardingStateService upsert SQL (pglite)', () => {
  let db: PgWorker;
  let service: AnalyticsOnboardingStateService;

  const base = {
    persona: 'school_admin',
    current_step: 1,
    total_steps: 3,
    completed_steps: [0],
    skipped_steps: [] as number[],
    correlation_id: CORR(1),
    metadata: {} as Record<string, unknown>,
  };
  const callerOf = (tenantId: string) => ({ userId: USER, tenantId });
  const stored = async () =>
    await db.query('SELECT * FROM public.onboarding_state');

  beforeAll(async () => {
    db = new PgWorker();
    const prisma = {
      $queryRaw: async (q: { text: string; values: unknown[] }) =>
        await db.query(q.text, q.values),
      onboarding_state: {
        findFirst: async ({
          where,
        }: {
          where: { user_id: string; tenant_id: string; persona: string };
        }) =>
          (
            await db.query(
              'SELECT * FROM public.onboarding_state WHERE user_id=$1::uuid AND tenant_id=$2::uuid AND persona=$3',
              [where.user_id, where.tenant_id, where.persona],
            )
          )[0] ?? null,
      },
    };
    await db.query('SELECT 1'); // pglite cold start can take many seconds
    service = new AnalyticsOnboardingStateService(
      prisma as unknown as PrismaService,
    );
  });
  afterAll(() => db.close());

  beforeEach(async () => {
    await db.exec(`
      DROP TABLE IF EXISTS public.onboarding_state;
      CREATE SCHEMA IF NOT EXISTS public;
      CREATE TABLE public.onboarding_state (
        id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
        user_id UUID NOT NULL, tenant_id UUID,
        persona VARCHAR(50) NOT NULL,
        current_step INTEGER DEFAULT 1, total_steps INTEGER DEFAULT 11,
        completed_steps TEXT[] DEFAULT ARRAY[]::TEXT[],
        correlation_id UUID, metadata JSONB DEFAULT '{}',
        started_at TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMPTZ(6),
        last_updated_at TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,
        skipped_steps JSONB DEFAULT '[]',
        CONSTRAINT onboarding_state_user_persona_unique UNIQUE (user_id, persona));`);
  });

  it('does not complete on first insert from duplicate completed indices', async () => {
    // Fails if the insert path counts cardinality without DISTINCT.
    await service.upsert(callerOf(TENANT_A), {
      ...base,
      completed_steps: [1, 1, 1],
    });
    expect((await stored())[0].completed_at).toBeNull();
  });

  it('completes on first insert when every distinct step is done', async () => {
    await service.upsert(callerOf(TENANT_A), {
      ...base,
      completed_steps: [0, 1, 2],
    });
    expect((await stored())[0].completed_at).not.toBeNull();
  });

  it('grows completed steps on update and never touches a completed row', async () => {
    await service.upsert(callerOf(TENANT_A), base);
    await service.upsert(callerOf(TENANT_A), {
      ...base,
      correlation_id: CORR(2),
      completed_steps: [1],
    });
    expect((await stored())[0].completed_steps).toEqual(['0', '1']);
    await service.upsert(callerOf(TENANT_A), {
      ...base,
      correlation_id: CORR(3),
      completed_steps: [2],
    });
    expect((await stored())[0].completed_at).not.toBeNull();
    await service.upsert(callerOf(TENANT_A), {
      ...base,
      correlation_id: CORR(4),
      current_step: 0,
    });
    expect((await stored())[0].current_step).toBe(1);
  });

  it('ignores a late retry of an older correlation id (A, B, A)', async () => {
    // Fails if only the latest correlation id is compared.
    await service.upsert(callerOf(TENANT_A), {
      ...base,
      current_step: 1,
      skipped_steps: [1],
      metadata: { v: 'A' },
    });
    await service.upsert(callerOf(TENANT_A), {
      ...base,
      correlation_id: CORR(2),
      current_step: 2,
      skipped_steps: [],
      metadata: { v: 'B' },
    });
    await service.upsert(callerOf(TENANT_A), {
      ...base,
      current_step: 1,
      skipped_steps: [1],
      metadata: { v: 'A' },
    });
    const [row] = await stored();
    expect(row.current_step).toBe(2);
    expect(row.skipped_steps).toEqual([]);
    expect((row.metadata as Row).v).toBe('B');
  });

  it('tracks a non-uuid correlation token and rejects its replay', async () => {
    await service.upsert(callerOf(TENANT_A), {
      ...base,
      correlation_id: 'client-token-1',
    });
    await service.upsert(callerOf(TENANT_A), {
      ...base,
      correlation_id: 'client-token-2',
      current_step: 2,
    });
    await service.upsert(callerOf(TENANT_A), {
      ...base,
      correlation_id: 'client-token-1',
      current_step: 0,
    });
    const [row] = await stored();
    expect(row.current_step).toBe(2);
    expect((row.metadata as Row).applied_correlation_ids).toEqual([
      'client-token-1',
      'client-token-2',
    ]);
  });

  it('keeps only the most recent 20 applied ids and ignores a client-set history', async () => {
    for (let i = 0; i < 25; i += 1) {
      await service.upsert(callerOf(TENANT_A), {
        ...base,
        correlation_id: `token-${i}`,
        metadata: { applied_correlation_ids: ['token-0-forged'] },
      });
    }
    const ids = ((await stored())[0].metadata as Row)
      .applied_correlation_ids as string[];
    expect(ids).toHaveLength(20);
    expect(ids[19]).toBe('token-24');
    expect(ids).not.toContain('token-0-forged');
  });

  it('never writes a row owned by another tenant, and 409s', async () => {
    await service.upsert(callerOf(TENANT_B), { ...base, current_step: 2 });
    await expect(
      service.upsert(callerOf(TENANT_A), {
        ...base,
        correlation_id: CORR(2),
        current_step: 0,
      }),
    ).rejects.toThrow('conflicts');
    const [row] = await stored();
    expect(row.tenant_id).toBe(TENANT_B);
    expect(row.current_step).toBe(2);
  });
});
