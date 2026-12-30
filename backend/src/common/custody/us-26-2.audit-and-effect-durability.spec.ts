import type { PrismaClient } from '@prisma/client';
import { ErrorCode } from '../errors/error-codes';
import {
  AuditFactUnavailableException,
  runAtomicAuditedMutation,
  type AuditFactBoundary,
} from './audit-atomicity.helper';
import {
  completionPredicate,
  completionWon,
  decideClaim,
  reclaimAction,
  type LeaseRow,
} from './job-lease.policy';
import {
  reconcileAttempt,
  runIrreversibleProviderAttempt,
  type CapabilityEffectHalt,
  type ProviderAttemptRequest,
  type ProviderAttemptStatus,
  type ProviderAttemptStore,
} from './provider-attempt.policy';

/**
 * US-26.2: audit and business state commit atomically; irreversible effects
 * keep a durable pre-attempt fact (composes FR-001, FR-003, FR-004).
 */

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A1 = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A2 = '66666666-6666-4666-8666-666666666666';

type Fault = AuditFactBoundary | 'NONE';

/** One durable "database" shared by two instances; each tx stages then commits. */
function sharedDb() {
  const rows = {
    business: [] as string[],
    audit: [] as string[],
    jobs: [] as string[],
  };
  const instance = (fault: Fault) =>
    ({
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
        if (fault === 'BEFORE_WRITE') throw new Error('db down');
        const staged = {
          business: [] as string[],
          audit: [] as string[],
          jobs: [] as string[],
        };
        const tx = {
          business: {
            write: async (v: string) => void staged.business.push(v),
          },
          jobs: {
            insert: async (v: string) => {
              if (fault === 'OUTBOX_WRITE')
                throw new Error('crash before job insert');
              staged.jobs.push(v);
              return 1;
            },
          },
          audit_logs: {
            create: async ({ data }: { data: { school_id: string } }) => {
              if (fault === 'AUDIT_WRITE')
                throw new Error('audit store unavailable');
              staged.audit.push(data.school_id);
              return { id: 'a' };
            },
          },
        };
        const out = await fn(tx);
        if (fault === 'COMMIT') throw new Error('commit lost');
        rows.business.push(...staged.business);
        rows.audit.push(...staged.audit);
        rows.jobs.push(...staged.jobs);
        return out;
      },
    }) as unknown as Pick<PrismaClient, '$transaction'>;
  return { rows, instance };
}

type Tx = {
  business: { write(v: string): Promise<void> };
  jobs: { insert(v: string): Promise<number> };
};

function admit(db: Pick<PrismaClient, '$transaction'>, schoolId: string) {
  return runAtomicAuditedMutation(db, {
    auditClass: 'Payment',
    scope: { tenantId: TENANT_A, schoolId },
    mutate: async (tx) => {
      await (tx as unknown as Tx).business.write(`payment@${schoolId}`);
      return 'ok';
    },
    fact: () => ({ userId: null, action: 'CREATE' }),
    outbox: (tx) => (tx as unknown as Tx).jobs.insert(`job@${schoolId}`),
  });
}

describe('US-26.2 BP-AUDIT-WRITE-AC-001 / BP-BLUEPRINT-0068-R01-AC-001 / 0200-R04', () => {
  it.each<AuditFactBoundary>(['BEFORE_WRITE', 'AUDIT_WRITE', 'OUTBOX_WRITE'])(
    'failure at %s rolls back before any effect with a typed unavailable outcome',
    async (boundary) => {
      const db = sharedDb();
      const err = await admit(db.instance(boundary), SCHOOL_A1).catch(
        (e: unknown) => e,
      );
      expect(err).toBeInstanceOf(AuditFactUnavailableException);
      expect((err as AuditFactUnavailableException).code).toBe(
        ErrorCode.AUDIT_FACT_UNAVAILABLE,
      );
      expect(db.rows).toEqual({ business: [], audit: [], jobs: [] });
    },
  );

  it('a commit failure is typed and leaves no partial row visible as admitted', async () => {
    const db = sharedDb();
    await expect(admit(db.instance('COMMIT'), SCHOOL_A1)).rejects.toMatchObject(
      { boundary: 'COMMIT' },
    );
    expect(db.rows.business).toEqual([]);
  });

  it('a success writes business, audit and job together, scoped to the right sibling school', async () => {
    const db = sharedDb();
    await admit(db.instance('NONE'), SCHOOL_A2);
    expect(db.rows).toEqual({
      business: [`payment@${SCHOOL_A2}`],
      audit: [SCHOOL_A2],
      jobs: [`job@${SCHOOL_A2}`],
    });
  });
});

describe('US-26.2 BP-BLUEPRINT-0015-R01-AC-001: crash between transition and job insert', () => {
  it('yields atomic rollback, never a transition without its recoverable job', async () => {
    const db = sharedDb();
    await admit(db.instance('OUTBOX_WRITE'), SCHOOL_A1).catch(() => undefined);
    expect(db.rows.business.length).toBe(db.rows.jobs.length);
    await admit(db.instance('NONE'), SCHOOL_A1);
    expect(db.rows.jobs).toEqual([`job@${SCHOOL_A1}`]); // exactly one recoverable job
  });

  it('revoked authority prevents a new effect when the recovered job runs', () => {
    expect(reclaimAction(false, false)).toBe('STOP_NO_NEW_EFFECT');
  });
});

describe('US-26.2 audit failure after provider initiation (FR-003)', () => {
  const request: ProviderAttemptRequest = {
    scope: { tenantId: TENANT_A, schoolId: SCHOOL_A1 },
    capability: 'payment.initiate',
    intentId: '44444444-4444-4444-8444-444444444444',
    effectId: 'eff-1',
    actorId: null,
  };

  it('keeps the durable pre-attempt fact, stops new effects and reconciles rather than relabels', async () => {
    const attempts = new Map<string, ProviderAttemptStatus>();
    const halted = new Set<string>();
    let auditUp = false;
    let initiations = 0;
    const store: ProviderAttemptStore = {
      reserve: async () => {
        attempts.set('att-1', 'RESERVED');
        return { attemptId: 'att-1', generation: 0 };
      },
      recordOutcome: async (_r, a, expected, next) => {
        if (!auditUp)
          throw new AuditFactUnavailableException(
            'AUDIT_WRITE',
            'ProviderAttempt',
          );
        if (attempts.get(a.attemptId) !== expected) return false;
        attempts.set(a.attemptId, next);
        return true;
      },
    };
    const halt: CapabilityEffectHalt = {
      isHalted: async (t, c) => halted.has(`${t}:${c}`),
      halt: async (t, c) => void halted.add(`${t}:${c}`),
    };
    const adapter = {
      initiate: async () => {
        initiations += 1;
        return { outcome: 'ACCEPTED' as const, providerReference: 'sandbox' };
      },
    };

    const first = await runIrreversibleProviderAttempt(
      { store, halt, adapter },
      request,
    );
    expect(first).toMatchObject({
      kind: 'PENDING_RECONCILIATION',
      halt: 'RECORDED',
    });
    expect(attempts.get('att-1')).toBe('RESERVED'); // durable pre-attempt fact, not relabeled

    await expect(
      runIrreversibleProviderAttempt({ store, halt, adapter }, request),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_EFFECTS_STOPPED,
    });
    expect(initiations).toBe(1);

    auditUp = true;
    await reconcileAttempt(
      store,
      request,
      { attemptId: 'att-1', generation: 0 },
      'RESERVED',
      'ACCEPTED',
    );
    expect(attempts.get('att-1')).toBe('ACCEPTED');
  });
});

describe('US-26.2 BP-BLUEPRINT-0067-R02 / 0301-R01: worker killed before and after the provider effect', () => {
  const now = new Date('2026-11-12T10:00:00Z');
  const expired = new Date('2026-11-12T09:59:00Z');
  const live = new Date('2026-11-12T10:05:00Z');
  const row = (over: Partial<LeaseRow>): LeaseRow => ({
    id: 'job-1',
    generation: 1,
    claimedBy: 'instance-a',
    leaseExpiresAt: expired,
    status: 'CLAIMED',
    ...over,
  });

  it('another instance claims only the expired generation', () => {
    expect(decideClaim(row({ leaseExpiresAt: live }), now)).toEqual({
      claim: false,
      reason: 'LEASE_HELD',
    });
    expect(decideClaim(row({}), now)).toEqual({
      claim: true,
      nextGeneration: 2,
    });
    expect(decideClaim(row({ status: 'COMPLETED' }), now)).toEqual({
      claim: false,
      reason: 'TERMINAL',
    });
  });

  it('killed before the effect: the recovered job re-checks authority before issuing', () => {
    expect(reclaimAction(true, false)).toBe('ISSUE_EFFECT');
    expect(reclaimAction(false, false)).toBe('STOP_NO_NEW_EFFECT');
  });

  it('killed after the effect: the recovered job reconciles the same effect, never re-issues', () => {
    expect(reclaimAction(true, true)).toBe('RECONCILE_EXISTING');
    expect(reclaimAction(false, true)).toBe('RECONCILE_EXISTING');
  });

  it("the stale worker's completion cannot win compare-and-set", () => {
    expect(completionPredicate('job-1', 1, 'instance-a')).toEqual({
      id: 'job-1',
      generation: 1,
      claimed_by: 'instance-a',
      status: 'CLAIMED',
    });
    // After instance-b claimed generation 2 the stale predicate matches 0 rows.
    expect(completionWon(0)).toBe(false);
    expect(completionWon(1)).toBe(true);
  });
});
