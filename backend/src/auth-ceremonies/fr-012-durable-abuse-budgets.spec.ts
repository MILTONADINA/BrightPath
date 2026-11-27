import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { AuthAbuseBudgetService } from './auth-abuse-budget.service';
import { APPROVED_ENV } from './auth-ceremonies.fixtures.spec-helper';
import {
  loadCeremonyConfig,
  type CeremonyConfig,
} from './ceremony-lifetimes.config';

// FR-012 (SECURITY_SPEC 1.6, INV-SEC-020/014): pre-authentication ceremonies
// are abuse-bounded with durable budgets shared by every instance; budgets are
// counters only (no account lockout lever) and a store failure is degraded,
// never open. Identifiers are stored only as keyed hashes.

const result = loadCeremonyConfig(APPROVED_ENV);
const config = (result as { ok: true; config: CeremonyConfig }).config;

/** One Postgres table twin shared by two service "instances". */
function sharedTable() {
  const rows = new Map<string, number>();
  const seen: unknown[][] = [];
  const db = {
    $queryRaw: async (sql: { values?: unknown[] }) => {
      const values = sql.values ?? [];
      seen.push(values);
      const k = String(values[0]);
      const n = (rows.get(k) ?? 0) + 1;
      rows.set(k, n);
      return [{ count: n }];
    },
  };
  return { db: db as unknown as PrismaService, seen };
}

const charge = (subject: string) => ({
  scope: 'recovery:account',
  subject,
  limit: 3,
  windowSeconds: 3600,
});

describe('FR-012 durable cross-instance abuse budgets', () => {
  it('shares one budget across two instances', async () => {
    const t = sharedTable();
    const a = new AuthAbuseBudgetService(t.db);
    const b = new AuthAbuseBudgetService(t.db);
    const outcomes = [];
    for (const svc of [a, b, a, b])
      outcomes.push(
        await svc.charge(config, [charge('victim@school.example')]),
      );
    expect(outcomes).toEqual([true, true, true, false]);
  });

  it('exhausting one identifier does not affect another (no school lockout)', async () => {
    const t = sharedTable();
    const svc = new AuthAbuseBudgetService(t.db);
    for (let i = 0; i < 5; i++)
      await svc.charge(config, [charge('victim@school.example')]);
    await expect(
      svc.charge(config, [charge('colleague@school.example')]),
    ).resolves.toBe(true);
  });

  it('never stores the clear identifier', async () => {
    const t = sharedTable();
    await new AuthAbuseBudgetService(t.db).charge(config, [
      charge('victim@school.example'),
    ]);
    expect(JSON.stringify(t.seen)).not.toContain('victim@school.example');
  });

  it('is degraded, not open, when the store fails', async () => {
    const db = {
      $queryRaw: async () => {
        throw new Error('connection reset');
      },
    } as unknown as PrismaService;
    await expect(
      new AuthAbuseBudgetService(db).charge(config, [charge('x')]),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.AUTH_CEREMONY_UNAVAILABLE },
    });
  });
});
