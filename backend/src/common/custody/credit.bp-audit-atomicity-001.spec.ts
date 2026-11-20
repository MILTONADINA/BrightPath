import type { Reflector } from '@nestjs/core';
import type { PrismaClient } from '@prisma/client';
import { AuditDisclosureGuard } from '../../audit/audit-disclosure.guard';
import type { PrismaService } from '../../prisma/prisma.service';
import { ErrorCode } from '../errors/error-codes';
import {
  AuditFactUnavailableException,
  runAtomicAuditedMutation,
} from './audit-atomicity.helper';
import {
  completionPredicate,
  completionWon,
  decideClaim,
  reclaimAction,
  type LeaseRow,
} from './job-lease.policy';
import {
  runIrreversibleProviderAttempt,
  type ProviderAttemptStatus,
  type ProviderAttemptStore,
} from './provider-attempt.policy';

/** Credited proofs for BP-AUDIT-ATOMICITY-001 (one title per row). */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const RES = '33333333-3333-4333-8333-333333333333';

type Tx = {
  biz: { write(v: string): Promise<void> };
  jobs: { put(v: string): Promise<number> };
};

/** Staged tx: a throw anywhere discards everything, like a rollback. */
function db(auditFails: boolean, jobFails = false) {
  const committed = {
    biz: [] as string[],
    audit: [] as string[],
    jobs: [] as string[],
  };
  const prisma = {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const s = {
        biz: [] as string[],
        audit: [] as string[],
        jobs: [] as string[],
      };
      const tx = {
        biz: { write: async (v: string) => void s.biz.push(v) },
        jobs: {
          put: async (v: string) => {
            if (jobFails) throw new Error('crash before job insert');
            s.jobs.push(v);
            return 1;
          },
        },
        audit_logs: {
          create: async ({ data }: { data: { resource_id: string } }) => {
            if (auditFails) throw new Error('audit down');
            s.audit.push(data.resource_id);
            return { id: 'a1' };
          },
        },
      };
      const out = await fn(tx);
      committed.biz.push(...s.biz);
      committed.audit.push(...s.audit);
      committed.jobs.push(...s.jobs);
      return out;
    },
  } as unknown as Pick<PrismaClient, '$transaction'>;
  return { prisma, committed };
}

const mutation = (withJob = false) => ({
  auditClass: 'Refund',
  scope: { tenantId: TENANT, schoolId: SCHOOL },
  mutate: async (tx: unknown) => {
    await (tx as Tx).biz.write('refund-row');
    return RES;
  },
  fact: (id: string) => ({
    userId: null,
    action: 'CREATE' as const,
    resourceId: id,
  }),
  ...(withJob ? { outbox: (tx: unknown) => (tx as Tx).jobs.put('job-1') } : {}),
});

function guard(createReceipt: jest.Mock) {
  const prisma = {
    audit_disclosure_receipts: { create: createReceipt },
    audit_exceptional_grants: { findFirst: jest.fn().mockResolvedValue(null) },
  } as unknown as PrismaService;
  const reflector = {
    getAllAndOverride: () => ({ route: 'GET /audit', scope: 'tenant' }),
  } as unknown as Reflector;
  return new AuditDisclosureGuard(reflector, prisma, { holds: () => false });
}
const ctx = {
  getHandler: () => undefined,
  getClass: () => undefined,
  switchToHttp: () => ({
    getRequest: () => ({
      user: { sub: 'admin-1', tenant_id: TENANT },
      userRoles: ['admin'],
      headers: { 'x-request-id': 'r1' },
    }),
  }),
} as never;

describe('BP-AUDIT-ATOMICITY-001 audit atomicity credited rows', () => {
  it('BP-AUDIT-ATOMICITY-001 FR-001: a failed audit insert rolls the business row back with the typed unavailable code', async () => {
    const ok = db(false);
    await expect(runAtomicAuditedMutation(ok.prisma, mutation())).resolves.toBe(
      RES,
    );
    expect(ok.committed).toMatchObject({ biz: ['refund-row'], audit: [RES] });

    const bad = db(true);
    const err = await runAtomicAuditedMutation(bad.prisma, mutation()).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(AuditFactUnavailableException);
    expect((err as AuditFactUnavailableException).code).toBe(
      ErrorCode.AUDIT_FACT_UNAVAILABLE,
    );
    expect(bad.committed).toEqual({ biz: [], audit: [], jobs: [] });
  });

  it('BP-AUDIT-ATOMICITY-001 FR-002: a disclosure whose receipt cannot be retained is refused before the handler can read', async () => {
    const receipt = jest.fn().mockResolvedValue({ id: 'rc1' });
    await expect(guard(receipt).canActivate(ctx)).resolves.toBe(true);
    expect(receipt.mock.calls[0][0].data).toMatchObject({
      kind: 'READ',
      tenant_id: TENANT,
      route: 'GET /audit',
    });

    const failing = jest
      .fn()
      .mockRejectedValue(new Error('receipt store down'));
    await expect(guard(failing).canActivate(ctx)).rejects.toThrow(
      'receipt store down',
    );
    expect(failing).toHaveBeenCalledTimes(1);
  });

  it('BP-AUDIT-ATOMICITY-001 FR-003: a lost outcome audit after initiation keeps RESERVED, halts new effects and never re-initiates', async () => {
    const status = new Map<string, ProviderAttemptStatus>();
    const calls: string[] = [];
    let halted = false;
    const store: ProviderAttemptStore = {
      reserve: async () => {
        calls.push('reserve');
        status.set('a', 'RESERVED');
        return { attemptId: 'a', generation: 0 };
      },
      recordOutcome: async () => {
        throw new AuditFactUnavailableException(
          'AUDIT_WRITE',
          'ProviderAttempt',
        );
      },
    };
    const deps = {
      store,
      halt: {
        isHalted: async () => halted,
        halt: async () => void (halted = true),
      },
      adapter: {
        initiate: async () => (
          calls.push('initiate'),
          { outcome: 'ACCEPTED' as const, providerReference: 'ref-1' }
        ),
      },
    };
    const req = {
      scope: { tenantId: TENANT, schoolId: SCHOOL },
      capability: 'pay',
      intentId: RES,
      effectId: 'e1',
      actorId: null,
    };
    await expect(
      runIrreversibleProviderAttempt(deps, req),
    ).resolves.toMatchObject({
      kind: 'PENDING_RECONCILIATION',
      halt: 'RECORDED',
    });
    expect(status.get('a')).toBe('RESERVED');
    await expect(
      runIrreversibleProviderAttempt(deps, { ...req, effectId: 'e2' }),
    ).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_EFFECTS_STOPPED,
    });
    expect(calls).toEqual(['reserve', 'initiate']);
  });

  it('BP-AUDIT-ATOMICITY-001 FR-004: a crash before the job insert rolls back and a stale worker loses the compare-and-set', async () => {
    const crash = db(false, true);
    await expect(
      runAtomicAuditedMutation(crash.prisma, mutation(true)),
    ).rejects.toBeInstanceOf(AuditFactUnavailableException);
    expect(crash.committed).toEqual({ biz: [], audit: [], jobs: [] });

    const row: LeaseRow = {
      id: 'j',
      generation: 2,
      claimedBy: 'w-a',
      leaseExpiresAt: new Date('2026-01-01T00:00:00Z'),
      status: 'CLAIMED',
    };
    const now = new Date('2026-01-01T00:10:00Z');
    expect(decideClaim(row, now)).toEqual({ claim: true, nextGeneration: 3 });
    expect(
      decideClaim(
        { ...row, leaseExpiresAt: new Date('2026-01-01T01:00:00Z') },
        now,
      ),
    ).toMatchObject({ claim: false });
    // Worker B claimed generation 3; worker A's generation-2 completion matches no row.
    expect(completionPredicate('j', 2, 'w-a').generation).not.toBe(
      completionPredicate('j', 3, 'w-b').generation,
    );
    expect(completionWon(0)).toBe(false);
    expect(reclaimAction(false, true)).toBe('RECONCILE_EXISTING');
    expect(reclaimAction(false, false)).toBe('STOP_NO_NEW_EFFECT');
  });

  it('BP-AUDIT-ATOMICITY-001 US-26.2: audit failure rolls back the transition and an undeclared class is refused before any transaction', async () => {
    const bad = db(true);
    await expect(
      runAtomicAuditedMutation(bad.prisma, mutation()),
    ).rejects.toBeInstanceOf(AuditFactUnavailableException);
    expect(bad.committed.biz).toEqual([]);
    const spy = jest.spyOn(bad.prisma, '$transaction');
    await expect(
      runAtomicAuditedMutation(bad.prisma, {
        ...mutation(),
        auditClass: 'NotDeclared',
      }),
    ).rejects.toMatchObject({ code: ErrorCode.AUDIT_CLASS_UNDECLARED });
    expect(spy).not.toHaveBeenCalled();
  });
});
