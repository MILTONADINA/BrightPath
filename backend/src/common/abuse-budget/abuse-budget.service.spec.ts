import { ProductionSignalService } from '../../audit/production-signal.service';
import { AbuseBudgetService } from './abuse-budget.service';
import {
  ABUSE_BUDGET_CONFIG,
  budgetConfigStatus,
  isApprovedBudgetConfig,
  type AbuseBudgetConfig,
} from './abuse-budget.config';
import {
  budgetKeyHash,
  budgetVerdict,
  degradedVerdict,
  planBudgetChecks,
} from './abuse-budget-policy.helper';

const NOW = 1_800_000_000_000;

/** Counter store double: conditional upsert with transaction rollback. */
function counterStore() {
  let counters = new Map<string, number>();
  let down = false;
  const prisma = {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      if (down) throw new Error('store unavailable');
      const snapshot = new Map(counters);
      const tx = {
        $queryRaw: async (sql: { values: unknown[] }) => {
          const [key, start, cost, , , limit] = sql.values as [
            string,
            Date,
            number,
            Date,
            string | null,
            number,
          ];
          const id = `${key}|${start.getTime()}`;
          const next = (counters.get(id) ?? 0) + cost;
          if (counters.has(id) && next > limit) return [];
          counters.set(id, next);
          return [{ count: next }];
        },
      };
      try {
        return await fn(tx);
      } catch (error) {
        counters = snapshot;
        throw error;
      }
    },
  };
  return {
    prisma,
    setDown: (v: boolean) => (down = v),
    total: () => [...counters.values()].reduce((a, b) => a + b, 0),
  };
}

function service(config: AbuseBudgetConfig = ABUSE_BUDGET_CONFIG) {
  const store = counterStore();
  const signals = new ProductionSignalService();
  return {
    store,
    signals,
    svc: new AbuseBudgetService(store.prisma as never, signals, config),
  };
}

describe('FR-006 layered durable budgets', () => {
  it('FR-006 composes opaque keys from origin, principal, tenant, operation and identifier', () => {
    const anon = planBudgetChecks(
      ABUSE_BUDGET_CONFIG,
      {
        operation: 'auth.recovery.request',
        origin: '198.51.100.7',
        targetIdentifier: 'Victim@School.test',
      },
      NOW,
    );
    expect(anon.map((c) => [c.dimension, c.effect])).toEqual([
      ['origin', 'deny'],
      ['origin_target', 'suppress'],
      ['target', 'suppress'],
    ]);
    expect(JSON.stringify(anon)).not.toMatch(/198\.51|victim|school\.test/i);
    const authed = planBudgetChecks(
      ABUSE_BUDGET_CONFIG,
      {
        operation: 'integrations.provider-test',
        origin: 'x',
        principalId: 'u1',
        tenantId: 't1',
        targetIdentifier: 'a@b.c',
      },
      NOW,
    );
    expect(authed.map((c) => c.dimension)).toEqual([
      'principal',
      'tenant',
      'target',
    ]);
    expect(budgetKeyHash('op', 'target', ['A'])).not.toBe(
      budgetKeyHash('op2', 'target', ['A']),
    );
    expect(
      planBudgetChecks(
        ABUSE_BUDGET_CONFIG,
        { operation: 'unknown', origin: 'x' },
        NOW,
      ),
    ).toEqual([]);
  });

  it('FR-006 reservations are atomic: a denied deny-dimension charges nothing', async () => {
    const config: AbuseBudgetConfig = {
      ...ABUSE_BUDGET_CONFIG,
      operations: {
        op: {
          operationClass: 'export',
          amplifying: false,
          credentialBearing: false,
          windowSeconds: 60,
          limits: { principal: 2, tenant: 1 },
        },
      },
    };
    const { svc, store } = service(config);
    expect(
      (
        await svc.reserve(
          { operation: 'op', origin: 'o', principalId: 'u1', tenantId: 't' },
          NOW,
        )
      ).allowed,
    ).toBe(true);
    const denied = await svc.reserve(
      { operation: 'op', origin: 'o', principalId: 'u1', tenantId: 't' },
      NOW,
    );
    expect(denied).toMatchObject({ allowed: false, deniedDimension: 'tenant' });
    expect(store.total()).toBe(2);
  });

  it('FR-006 store outage degrades to a conservative per-origin cap, never unlimited', async () => {
    const { svc, store, signals } = service();
    store.setDown(true);
    const verdicts = [];
    for (
      let i = 0;
      i < ABUSE_BUDGET_CONFIG.degradedOriginCapPerWindow + 1;
      i += 1
    ) {
      verdicts.push(
        await svc.reserve(
          { operation: 'auth.login', origin: 'nat', principalId: null },
          NOW,
        ),
      );
    }
    expect(verdicts.slice(0, -1).every((v) => v.allowed)).toBe(true);
    expect(verdicts[verdicts.length - 1].allowed).toBe(false);
    expect(
      signals
        .snapshot()
        .signals.some((s) => s.name === 'quota_store_error_total'),
    ).toBe(true);
    expect(degradedVerdict(ABUSE_BUDGET_CONFIG, 1).suppressAmplification).toBe(
      true,
    );
  });
});

describe('FR-007 no shared-NAT or victim lockout', () => {
  it('FR-007 a victim identifier never denies; it only bounds amplification', () => {
    const checks = planBudgetChecks(
      ABUSE_BUDGET_CONFIG,
      {
        operation: 'auth.recovery.request',
        origin: 'o',
        targetIdentifier: 'v',
      },
      NOW,
    );
    const verdict = budgetVerdict(ABUSE_BUDGET_CONFIG, checks, [
      true,
      false,
      false,
    ]);
    expect(verdict).toMatchObject({
      allowed: true,
      suppressAmplification: true,
      suppressedBy: ['origin_target', 'target'],
    });
  });

  it('FR-007 authenticated users behind one address are metered per principal, not per origin', () => {
    const checks = planBudgetChecks(
      ABUSE_BUDGET_CONFIG,
      { operation: 'auth.login', origin: 'nat', principalId: 'u1' },
      NOW,
    );
    expect(checks.map((c) => c.dimension)).toEqual(['principal']);
  });
});

describe('FR-008 versioned, unapproved provisional configuration', () => {
  it('FR-008 the shipped numbers are provisional and never reported as approved', () => {
    expect(isApprovedBudgetConfig(ABUSE_BUDGET_CONFIG)).toBe(false);
    expect(budgetConfigStatus(ABUSE_BUDGET_CONFIG)).toBe('provisional');
    expect(ABUSE_BUDGET_CONFIG.version).toMatch(/provisional/);
    const flaggedOnly = { ...ABUSE_BUDGET_CONFIG, approved: true };
    expect(isApprovedBudgetConfig(flaggedOnly)).toBe(false);
  });

  it('FR-008 only a calibrated, non-provisional version counts as approved', () => {
    const calibrated: AbuseBudgetConfig = {
      ...ABUSE_BUDGET_CONFIG,
      version: '2027-01-01.1',
      approved: true,
      calibration: {
        lb33Receipt: 'r33',
        lb34Receipt: 'r34',
        measuredAt: '2027-01-01',
      },
    };
    expect(budgetConfigStatus(calibrated)).toBe('approved');
  });
});

describe('US-55.2 200 users behind one address and a victim-naming attacker', () => {
  it('US-55.2 keeps legitimate success, does not lock the victim and bounds mail per target', async () => {
    const { svc } = service();
    let legitimateOk = 0;
    for (let u = 0; u < 200; u += 1) {
      const v = await svc.reserve(
        {
          operation: 'auth.login',
          origin: 'school-nat',
          principalId: `user-${u}`,
        },
        NOW,
      );
      if (v.allowed) legitimateOk += 1;
    }
    let mailsSent = 0;
    for (let i = 0; i < 500; i += 1) {
      const v = await svc.reserve(
        {
          operation: 'auth.recovery.request',
          origin: 'school-nat',
          targetIdentifier: 'victim@school.test',
        },
        NOW,
      );
      if (v.allowed && !v.suppressAmplification) mailsSent += 1;
    }
    const victim = await svc.reserve(
      { operation: 'auth.login', origin: 'school-nat', principalId: 'victim' },
      NOW,
    );
    const neighbour = await svc.reserve(
      {
        operation: 'auth.recovery.request',
        origin: 'school-nat',
        targetIdentifier: 'other@school.test',
      },
      NOW,
    );
    expect(legitimateOk / 200).toBeGreaterThanOrEqual(0.99);
    expect(victim.allowed).toBe(true);
    expect(neighbour).toMatchObject({
      allowed: true,
      suppressAmplification: false,
    });
    expect(mailsSent).toBeLessThanOrEqual(
      ABUSE_BUDGET_CONFIG.operations['auth.recovery.request'].limits.target!,
    );
  });
});
