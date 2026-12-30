import type { PrismaClient } from '@prisma/client';
import { ErrorCode } from '../errors/error-codes';
import { isProvenNoEffect } from '../errors/proven-no-effect-conflict.exception';
import {
  AuditFactUnavailableException,
  runAtomicAuditedMutation,
  type AtomicAuditedMutation,
} from './audit-atomicity.helper';
import {
  resolveAuditClass,
  resolveRoutineAuditPolicy,
} from './audit-required-class.registry';

/**
 * FR-001 (BP-AUDIT-ATOMICITY-001): the reversible business transition and its
 * minimum audit/outbox fact commit together or not at all, at every boundary.
 */

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A1 = '22222222-2222-4222-8222-222222222222';
const RESOURCE = '33333333-3333-4333-8333-333333333333';

interface Faults {
  beginFails?: boolean;
  auditThrows?: boolean;
  auditReturnsNothing?: boolean;
  commitFails?: boolean;
}

/** In-memory stand-in for a Prisma interactive transaction with rollback. */
function fakeDb(faults: Faults = {}) {
  const committed = {
    business: [] as string[],
    audit: [] as Record<string, unknown>[],
    outbox: [] as string[],
  };
  let transactions = 0;
  const prisma = {
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      transactions += 1;
      if (faults.beginFails) throw new Error('connection refused');
      const staged = {
        business: [] as string[],
        audit: [] as Record<string, unknown>[],
        outbox: [] as string[],
      };
      const tx = {
        business: {
          write: async (v: string) => {
            staged.business.push(v);
          },
        },
        outbox: {
          write: async (v: string) => {
            staged.outbox.push(v);
            return 1;
          },
        },
        audit_logs: {
          create: async ({ data }: { data: Record<string, unknown> }) => {
            if (faults.auditThrows) throw new Error('audit_logs unavailable');
            if (faults.auditReturnsNothing) return null;
            staged.audit.push(data);
            return { id: 'audit-1' };
          },
        },
      };
      const result = await fn(tx); // a throw here discards `staged` (rollback)
      if (faults.commitFails) throw new Error('commit failed');
      committed.business.push(...staged.business);
      committed.audit.push(...staged.audit);
      committed.outbox.push(...staged.outbox);
      return result;
    },
  };
  return {
    prisma: prisma as unknown as Pick<PrismaClient, '$transaction'>,
    committed,
    transactions: () => transactions,
  };
}

type FakeTx = {
  business: { write(v: string): Promise<void> };
  outbox: { write(v: string): Promise<number> };
};

function mutation(
  over: Partial<AtomicAuditedMutation<string>> = {},
): AtomicAuditedMutation<string> {
  return {
    auditClass: 'Payment',
    scope: { tenantId: TENANT_A, schoolId: SCHOOL_A1 },
    mutate: async (tx) => {
      await (tx as unknown as FakeTx).business.write('payment-row');
      return RESOURCE;
    },
    fact: (id) => ({
      userId: null,
      action: 'CREATE',
      resourceId: id,
      changes: { amount: '10.00' },
    }),
    ...over,
  };
}

async function expectUnavailable(p: Promise<unknown>, boundary: string) {
  const err = await p.then(
    () => {
      throw new Error('expected AUDIT.FACT.UNAVAILABLE');
    },
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(AuditFactUnavailableException);
  const ex = err as AuditFactUnavailableException;
  expect(ex.code).toBe(ErrorCode.AUDIT_FACT_UNAVAILABLE);
  expect(ex.boundary).toBe(boundary);
  // No protected identifier leaks into the response body.
  expect(JSON.stringify(ex.getResponse())).not.toContain(TENANT_A);
  expect(JSON.stringify(ex.getResponse())).not.toContain(SCHOOL_A1);
  return ex;
}

describe('FR-001 audit/business atomicity', () => {
  it('commits the business row and the scoped audit fact together', async () => {
    const db = fakeDb();
    await expect(runAtomicAuditedMutation(db.prisma, mutation())).resolves.toBe(
      RESOURCE,
    );
    expect(db.committed.business).toEqual(['payment-row']);
    expect(db.committed.audit).toHaveLength(1);
    expect(db.committed.audit[0]).toMatchObject({
      tenant_id: TENANT_A,
      school_id: SCHOOL_A1,
      resource_type: 'Payment',
      resource_id: RESOURCE,
      action: 'CREATE',
    });
  });

  it('refuses an undeclared audit class before opening a transaction', async () => {
    const db = fakeDb();
    await expect(
      runAtomicAuditedMutation(
        db.prisma,
        mutation({ auditClass: 'SomethingNew' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.AUDIT_CLASS_UNDECLARED });
    expect(db.transactions()).toBe(0);
  });

  it('BEFORE_WRITE: a school-scoped class without a school fails before any write', async () => {
    const db = fakeDb();
    const ex = await expectUnavailable(
      runAtomicAuditedMutation(
        db.prisma,
        mutation({ scope: { tenantId: TENANT_A, schoolId: null } }),
      ),
      'BEFORE_WRITE',
    );
    expect(isProvenNoEffect(ex)).toBe(true);
    expect(db.transactions()).toBe(0);
  });

  it('BEFORE_WRITE: the transaction cannot start', async () => {
    const db = fakeDb({ beginFails: true });
    await expectUnavailable(
      runAtomicAuditedMutation(db.prisma, mutation()),
      'BEFORE_WRITE',
    );
    expect(db.committed.business).toEqual([]);
  });

  it.each<[string, Faults]>([
    ['audit insert throws', { auditThrows: true }],
    ['audit insert retains no row', { auditReturnsNothing: true }],
  ])(
    'AUDIT_WRITE (%s): business write rolls back with a typed outcome',
    async (_l, faults) => {
      const db = fakeDb(faults);
      const ex = await expectUnavailable(
        runAtomicAuditedMutation(db.prisma, mutation()),
        'AUDIT_WRITE',
      );
      expect(isProvenNoEffect(ex)).toBe(true);
      expect(db.committed.business).toEqual([]);
      expect(db.committed.audit).toEqual([]);
    },
  );

  it('AUDIT_WRITE: the fact cannot be built from the result', async () => {
    const db = fakeDb();
    await expectUnavailable(
      runAtomicAuditedMutation(
        db.prisma,
        mutation({
          fact: () => {
            throw new Error('builder failed');
          },
        }),
      ),
      'AUDIT_WRITE',
    );
    expect(db.committed.business).toEqual([]);
  });

  it.each<[string, (tx: unknown) => Promise<number>]>([
    ['throws', async () => Promise.reject(new Error('outbox down'))],
    ['retains zero rows', async () => 0],
  ])('OUTBOX_WRITE (outbox %s): everything rolls back', async (_l, outbox) => {
    const db = fakeDb();
    await expectUnavailable(
      runAtomicAuditedMutation(
        db.prisma,
        mutation({ outbox: (tx) => outbox(tx) }),
      ),
      'OUTBOX_WRITE',
    );
    expect(db.committed).toEqual({ business: [], audit: [], outbox: [] });
  });

  it('commits a declared outbox fact with the transition', async () => {
    const db = fakeDb();
    await runAtomicAuditedMutation(
      db.prisma,
      mutation({
        outbox: (tx) =>
          (tx as unknown as FakeTx).outbox.write('payment.recorded'),
      }),
    );
    expect(db.committed.outbox).toEqual(['payment.recorded']);
  });

  it('COMMIT: a failed commit is typed but never claims proven no-effect', async () => {
    const db = fakeDb({ commitFails: true });
    const ex = await expectUnavailable(
      runAtomicAuditedMutation(db.prisma, mutation()),
      'COMMIT',
    );
    expect(isProvenNoEffect(ex)).toBe(false);
  });

  it('rethrows a business error from the mutation unchanged', async () => {
    const db = fakeDb();
    const business = new Error('invoice already settled');
    await expect(
      runAtomicAuditedMutation(
        db.prisma,
        mutation({ mutate: async () => Promise.reject(business) }),
      ),
    ).rejects.toBe(business);
    expect(db.committed.audit).toEqual([]);
  });
});

describe('FR-001 declared audit classes', () => {
  it('audit requirement is declared in the closed registry, not opted into', () => {
    expect(resolveAuditClass('Payment')).toMatchObject({
      declared: true,
      declaration: { treatment: 'ATOMIC_WITH_MUTATION', schoolScoped: true },
    });
    expect(resolveAuditClass('Unknown')).toEqual({
      declared: false,
      reason: 'UNDECLARED',
    });
    expect(resolveAuditClass(undefined)).toEqual({
      declared: false,
      reason: 'UNDECLARED',
    });
  });

  it('a routine class is never assumed atomic, and an unknown profile is undeclared', () => {
    expect(
      resolveRoutineAuditPolicy('FIRST_SCHOOL_PORTAL_V1', 'RoutineRead'),
    ).toEqual({
      declared: true,
      policy: 'NON_ATOMIC_LOGGED',
      assumedAtomic: false,
    });
    expect(
      resolveRoutineAuditPolicy('UNKNOWN_PROFILE', 'RoutineRead'),
    ).toMatchObject({
      declared: false,
      assumedAtomic: false,
    });
    expect(
      resolveRoutineAuditPolicy('FIRST_SCHOOL_PORTAL_V1', 'Payment'),
    ).toMatchObject({
      declared: false,
    });
  });

  it('a routine class cannot be pushed through the atomic mutation path', async () => {
    const db = fakeDb();
    await expect(
      runAtomicAuditedMutation(
        db.prisma,
        mutation({ auditClass: 'RoutineRead' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.AUDIT_CLASS_UNDECLARED });
  });
});
