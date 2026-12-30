// G3.5 / INV-SEC-083 on a real PostgreSQL engine (PGlite in a child process).
//
// The SQL under test is the exact statement AuthAbuseBudgetService emits: the
// service runs unchanged against a capturing prisma double, and the captured
// statements are then issued interleaved on one PGlite connection. The proof is
// that the upsert counter hands every interleaved attempt a distinct count and
// that exactly the configured limit is admitted. It is NOT multi-connection
// concurrency, which needs the local Supabase stack (not run here).
//
// Mutation: changing the DO UPDATE clause to `SET count = 1` (a lost update)
// makes every attempt see count 1 and fails this spec.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { PrismaService } from '../prisma/prisma.service';
import { AuthAbuseBudgetService } from './auth-abuse-budget.service';
import { AUTH_ABUSE_BUDGET_DDL } from './auth-abuse-budget.pglite-ddl.helper';

const RUNNER = join(__dirname, 'auth-abuse-budget.pglite-runner.mjs');
const LIMIT = 3;
const ATTEMPTS = 6;
const WINDOW_SECONDS = 900;

interface CapturedStatement {
  text: string;
  values: unknown[];
}

const CHARGE = {
  scope: 'recovery:account',
  subject: 'victim@school.example',
  limit: LIMIT,
  windowSeconds: WINDOW_SECONDS,
};

/** Runs the real service charge path against a capturing double and returns the SQL it emitted. */
async function captureServiceStatements(): Promise<CapturedStatement[]> {
  const captured: CapturedStatement[] = [];
  const prisma = Object.assign(Object.create(PrismaService.prototype), {
    $queryRaw: (query: CapturedStatement) => {
      captured.push({ text: query.text, values: query.values });
      return Promise.resolve([{ count: 1 }]);
    },
  });
  const service = new AuthAbuseBudgetService(prisma);
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    await service.charge({ hashKey: Buffer.alloc(32, 7) }, [CHARGE]);
  }
  return captured;
}

/**
 * Feeds the counts PostgreSQL returned, one per attempt in order, into the real
 * service and returns its admit/refuse decision per attempt. The refusal is the
 * service's own `count > limit` rule, not a re-implementation in the test.
 */
async function serviceDecisions(counts: number[]): Promise<boolean[]> {
  let next = 0;
  const prisma = Object.assign(Object.create(PrismaService.prototype), {
    $queryRaw: () => Promise.resolve([{ count: counts[next++] }]),
  });
  const service = new AuthAbuseBudgetService(prisma);
  const decisions: boolean[] = [];
  for (let attempt = 0; attempt < counts.length; attempt += 1) {
    decisions.push(
      await service.charge({ hashKey: Buffer.alloc(32, 7) }, [CHARGE]),
    );
  }
  return decisions;
}

describe('INV-SEC-083 auth_abuse_budgets counter on PostgreSQL (PGlite, interleaved statements)', () => {
  let observed: { counts: number[]; stored: number[] };
  let decisions: boolean[];

  beforeAll(async () => {
    const statements = await captureServiceStatements();
    expect(statements).toHaveLength(ATTEMPTS);
    observed = JSON.parse(
      execFileSync(process.execPath, [RUNNER], {
        input: JSON.stringify({ ddl: AUTH_ABUSE_BUDGET_DDL, statements }),
        maxBuffer: 16 * 1024 * 1024,
        timeout: 240_000,
      }).toString(),
    ) as { counts: number[]; stored: number[] };
    decisions = await serviceDecisions(observed.counts);
  }, 260_000);

  it('gives every interleaved attempt a distinct count (atomic increment, no lost update)', () => {
    const sorted = [...observed.counts].sort((a, b) => a - b);
    expect(sorted).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('stores exactly one counter row whose count equals the number of attempts', () => {
    expect(observed.stored).toEqual([ATTEMPTS]);
  });

  it('admits the first LIMIT attempts and refuses attempt LIMIT+1 and every later one via the real service', () => {
    expect(decisions.filter(Boolean)).toHaveLength(LIMIT);
    expect(decisions[LIMIT]).toBe(false);
    expect(decisions).toEqual([true, true, true, false, false, false]);
  });
});
