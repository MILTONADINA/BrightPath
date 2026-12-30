import type { PrismaClient } from '@prisma/client';
import { ErrorCode } from '../errors/error-codes';
import { isProvenNoEffect } from '../errors/proven-no-effect-conflict.exception';
import { AuditFactUnavailableException } from './audit-atomicity.helper';
import {
  AFTER_INITIATION_AUDIT_FAILURE,
  decideReconciliation,
  prismaProviderAttemptStore,
  reconcileAttempt,
  reconcilerMay,
  runIrreversibleProviderAttempt,
  type CapabilityEffectHalt,
  type IrreversibleProviderAdapter,
  type ProviderAttemptRequest,
  type ProviderAttemptStatus,
  type ProviderAttemptStore,
} from './provider-attempt.policy';

/**
 * FR-003 (BP-AUDIT-ATOMICITY-001): a durable pre-attempt fact precedes every
 * irreversible provider request; after initiation an audit failure stops new
 * effects and never undoes or relabels the external world.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';

const request: ProviderAttemptRequest = {
  scope: { tenantId: TENANT, schoolId: SCHOOL },
  capability: 'payment.initiate',
  intentId: '44444444-4444-4444-8444-444444444444',
  effectId: 'eff-1',
  actorId: null,
};

function harness(
  opts: {
    halted?: boolean | 'THROW';
    reserveFails?: unknown;
    provider?: 'ACCEPTED' | 'REJECTED' | 'THROW';
    outcomeWrite?: 'OK' | 'THROW' | 'CAS_LOST';
    haltFails?: boolean;
  } = {},
) {
  const log: string[] = [];
  const attempts = new Map<string, ProviderAttemptStatus>();
  const halts = new Set<string>();
  let outcomeWrite = opts.outcomeWrite ?? 'OK';
  const store: ProviderAttemptStore = {
    reserve: async () => {
      log.push('reserve');
      if (opts.reserveFails) throw opts.reserveFails;
      attempts.set('att-1', 'RESERVED');
      return { attemptId: 'att-1', generation: 0 };
    },
    recordOutcome: async (_r, a, expected, next) => {
      log.push(`record:${next}`);
      if (outcomeWrite === 'THROW')
        throw new AuditFactUnavailableException(
          'AUDIT_WRITE',
          'ProviderAttempt',
        );
      if (outcomeWrite === 'CAS_LOST' || attempts.get(a.attemptId) !== expected)
        return false;
      attempts.set(a.attemptId, next);
      return true;
    },
  };
  const halt: CapabilityEffectHalt = {
    isHalted: async (t, c) => {
      if (opts.halted === 'THROW') throw new Error('halt store down');
      return opts.halted === true || halts.has(`${t}:${c}`);
    },
    halt: async (t, c) => {
      log.push('halt');
      if (opts.haltFails) throw new Error('halt write failed');
      halts.add(`${t}:${c}`);
    },
  };
  const adapter: IrreversibleProviderAdapter = {
    initiate: async () => {
      log.push('initiate');
      if (opts.provider === 'THROW') throw new Error('timeout');
      return {
        outcome: opts.provider ?? 'ACCEPTED',
        providerReference: 'sandbox-ref-1',
      };
    },
  };
  return {
    deps: { store, halt, adapter },
    log,
    attempts,
    halts,
    restoreAuditPath: () => {
      outcomeWrite = 'OK';
    },
  };
}

describe('FR-003 durable pre-attempt fact', () => {
  it('records the reservation before the provider request and the outcome after it', async () => {
    const h = harness();
    await expect(
      runIrreversibleProviderAttempt(h.deps, request),
    ).resolves.toEqual({
      kind: 'RECORDED',
      attemptId: 'att-1',
      status: 'ACCEPTED',
    });
    expect(h.log).toEqual(['reserve', 'initiate', 'record:ACCEPTED']);
  });

  it('never calls the provider when the reservation cannot be retained', async () => {
    const h = harness({
      reserveFails: new AuditFactUnavailableException(
        'AUDIT_WRITE',
        'ProviderAttempt',
      ),
    });
    const err = await runIrreversibleProviderAttempt(h.deps, request).catch(
      (e: unknown) => e,
    );
    expect(err).toMatchObject({ code: ErrorCode.PROVIDER_ATTEMPT_UNRECORDED });
    expect(isProvenNoEffect(err)).toBe(true);
    expect(h.log).toEqual(['reserve']);
  });

  it('does not claim proven no-effect when the reservation commit was indeterminate', async () => {
    const h = harness({
      reserveFails: new AuditFactUnavailableException(
        'COMMIT',
        'ProviderAttempt',
      ),
    });
    const err = await runIrreversibleProviderAttempt(h.deps, request).catch(
      (e: unknown) => e,
    );
    expect(isProvenNoEffect(err)).toBe(false);
    expect(h.log).not.toContain('initiate');
  });

  it('a lost provider response is INDETERMINATE, never relabeled REJECTED', async () => {
    const h = harness({ provider: 'THROW' });
    await expect(
      runIrreversibleProviderAttempt(h.deps, request),
    ).resolves.toMatchObject({
      kind: 'RECORDED',
      status: 'INDETERMINATE',
    });
  });
});

describe('FR-003 audit failure after initiation', () => {
  it('keeps the attempt as-is, stops new effects, and reconciliation records the outcome', async () => {
    const h = harness({ outcomeWrite: 'THROW' });
    const result = await runIrreversibleProviderAttempt(h.deps, request);
    expect(result).toEqual({
      kind: 'PENDING_RECONCILIATION',
      attemptId: 'att-1',
      halt: 'RECORDED',
    });
    // Not undone, not relabeled.
    expect(h.attempts.get('att-1')).toBe('RESERVED');
    expect(AFTER_INITIATION_AUDIT_FAILURE).toMatchObject({
      undoExternalEffect: false,
      relabelAttempt: false,
    });

    // New effects for that capability stop.
    const next = await runIrreversibleProviderAttempt(h.deps, {
      ...request,
      effectId: 'eff-2',
    }).catch((e: unknown) => e);
    expect(next).toMatchObject({ code: ErrorCode.PROVIDER_EFFECTS_STOPPED });
    expect(h.log.filter((l) => l === 'initiate')).toHaveLength(1);

    // Least-privileged reconciliation still records the eventual outcome.
    h.restoreAuditPath();
    const rec = await reconcileAttempt(
      h.deps.store,
      request,
      { attemptId: 'att-1', generation: 0 },
      'RESERVED',
      'ACCEPTED',
    );
    expect(rec).toEqual({ action: 'RECORD', next: 'ACCEPTED', recorded: true });
    expect(h.attempts.get('att-1')).toBe('ACCEPTED');
  });

  it('resolves (never throws) even when the halt itself cannot be persisted', async () => {
    const h = harness({ outcomeWrite: 'THROW', haltFails: true });
    await expect(
      runIrreversibleProviderAttempt(h.deps, request),
    ).resolves.toMatchObject({
      kind: 'PENDING_RECONCILIATION',
      halt: 'FAILED',
    });
  });

  it('a lost CAS to a concurrent reconciler does not halt the capability', async () => {
    const h = harness({ outcomeWrite: 'CAS_LOST' });
    await expect(
      runIrreversibleProviderAttempt(h.deps, request),
    ).resolves.toMatchObject({
      kind: 'PENDING_RECONCILIATION',
      halt: 'NOT_REQUIRED',
    });
    expect(h.halts.size).toBe(0);
  });

  it.each<[boolean | 'THROW']>([[true], ['THROW']])(
    'a halted or unknown halt state denies (%s)',
    async (halted) => {
      const h = harness({ halted });
      await expect(
        runIrreversibleProviderAttempt(h.deps, request),
      ).rejects.toMatchObject({
        code: ErrorCode.PROVIDER_EFFECTS_STOPPED,
      });
      expect(h.log).toEqual([]);
    },
  );
});

describe('FR-003 reconciliation policy', () => {
  it.each<
    [ProviderAttemptStatus, Parameters<typeof decideReconciliation>[1], string]
  >([
    ['RESERVED', 'ACCEPTED', 'RECORD'],
    ['INDETERMINATE', 'REJECTED', 'RECORD'],
    ['RESERVED', 'NOT_FOUND', 'NO_CHANGE'],
    ['INDETERMINATE', 'UNAVAILABLE', 'NO_CHANGE'],
    ['ACCEPTED', 'ACCEPTED', 'NO_CHANGE'],
    ['ACCEPTED', 'REJECTED', 'ESCALATE_CONFLICT'],
    ['REJECTED', 'ACCEPTED', 'ESCALATE_CONFLICT'],
  ])('%s observed %s → %s', (current, observed, action) => {
    expect(decideReconciliation(current, observed).action).toBe(action);
  });

  it('the reconciler may read status and record outcomes, never initiate', () => {
    expect(reconcilerMay('provider.status.read')).toBe(true);
    expect(reconcilerMay('provider_attempt.outcome.record')).toBe(true);
    expect(reconcilerMay('provider.request.initiate')).toBe(false);
  });
});

describe('FR-003 Prisma-backed attempt store', () => {
  function fakePrisma(updateCount: number) {
    const committed = {
      attempts: [] as Record<string, unknown>[],
      audit: [] as Record<string, unknown>[],
      wheres: [] as Record<string, unknown>[],
    };
    const prisma = {
      $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
        const staged = {
          attempts: [] as Record<string, unknown>[],
          audit: [] as Record<string, unknown>[],
        };
        const tx = {
          custody_provider_attempts: {
            create: async ({ data }: { data: Record<string, unknown> }) => {
              staged.attempts.push(data);
              return {
                id: '55555555-5555-4555-8555-555555555555',
                generation: 0,
              };
            },
            updateMany: async ({
              where,
            }: {
              where: Record<string, unknown>;
            }) => {
              committed.wheres.push(where);
              return { count: updateCount };
            },
          },
          audit_logs: {
            create: async ({ data }: { data: Record<string, unknown> }) => {
              staged.audit.push(data);
              return { id: 'audit-1' };
            },
          },
        };
        const result = await fn(tx);
        committed.attempts.push(...staged.attempts);
        committed.audit.push(...staged.audit);
        return result;
      },
    };
    return {
      prisma: prisma as unknown as Pick<PrismaClient, '$transaction'>,
      committed,
    };
  }

  it('reserve writes the scoped attempt row and its audit fact in one transaction', async () => {
    const db = fakePrisma(1);
    const store = prismaProviderAttemptStore(db.prisma);
    await expect(store.reserve(request)).resolves.toEqual({
      attemptId: '55555555-5555-4555-8555-555555555555',
      generation: 0,
    });
    expect(db.committed.attempts[0]).toMatchObject({
      tenant_id: TENANT,
      school_id: SCHOOL,
      status: 'RESERVED',
    });
    expect(db.committed.audit[0]).toMatchObject({
      tenant_id: TENANT,
      school_id: SCHOOL,
      resource_type: 'ProviderAttempt',
    });
  });

  it('recordOutcome compares tenant, school, generation and status; a lost CAS audits nothing', async () => {
    const db = fakePrisma(0);
    const store = prismaProviderAttemptStore(db.prisma);
    const attempt = {
      attemptId: '55555555-5555-4555-8555-555555555555',
      generation: 3,
    };
    await expect(
      store.recordOutcome(request, attempt, 'RESERVED', 'ACCEPTED', 'ref'),
    ).resolves.toBe(false);
    expect(db.committed.wheres[0]).toEqual({
      id: attempt.attemptId,
      tenant_id: TENANT,
      school_id: SCHOOL,
      generation: 3,
      status: 'RESERVED',
    });
    expect(db.committed.audit).toEqual([]);
  });
});
