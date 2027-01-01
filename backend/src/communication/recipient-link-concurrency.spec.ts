import { ConflictException } from '@nestjs/common';
import { RecipientLinkService } from './recipient-link.service';

// The grant re-read and the guardian-link rule are proved through the route in
// recipient-link-stored-grant.FR-015.http.spec.ts; this file is about the rest.
jest.mock('./recipient-link-grant.helper', () => ({
  assertDispatchGrantNow: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./recipient-link-guardian.helper', () => ({
  GUARDIAN_LIMIT: 100,
  linkableGuardians: jest.fn((_db, _tenant, _learner) =>
    Promise.resolve({ has: () => true }),
  ),
}));

/**
 * features/feature-09 FR-015 (BP-COMMS-RECIPIENT-LINK-AC-001). Two concurrent
 * establishes for the same learner, person and purpose must give exactly one
 * relationship. The learner row lock is modelled as a per-learner mutex: the
 * transaction's FOR UPDATE query takes it and the transaction releases it when it
 * settles, which is the commit/rollback behaviour of a real row lock.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const LEARNER = '55555555-5555-4555-8555-555555555555';
const GUARDIAN = '66666666-6666-4666-8666-666666666666';
const FROM = '2026-01-01T00:00:00.000Z';
const ALL_SCHOOLS = { tenantWide: true, organizationIds: [] as string[] };
const FIRST_INTENT = '7c3d4e5f-6071-4182-9a93-a4b5c6d7e8f9';
const SECOND_INTENT = '9e5f6071-8293-44a5-8bb5-c6d7e8f9012b';

const tick = () => new Promise((resolve) => setImmediate(resolve));

type Where = Record<string, unknown>;

function matches(row: Record<string, unknown>, where: Where): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (key === 'OR') {
      return (value as Where[]).some((clause) => matches(row, clause));
    }
    const actual = row[key];
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      const op = value as Record<string, unknown>;
      if ('in' in op) return (op.in as unknown[]).includes(actual);
      if ('gt' in op) return (actual as Date) > (op.gt as Date);
    }
    return actual === value;
  });
}

function concurrentHarness(options: { learnerInTenant?: boolean } = {}) {
  const rows: Array<Record<string, unknown>> = [];
  const txs: ReturnType<typeof newTx>['tx'][] = [];
  let lockTail: Promise<void> = Promise.resolve();
  const lockOrder: string[] = [];

  function newTx() {
    let releaseOwn: () => void = () => undefined;
    const tx = {
      $queryRaw: jest.fn(async () => {
        const previous = lockTail;
        lockTail = new Promise<void>((resolve) => (releaseOwn = resolve));
        await previous;
        lockOrder.push('locked');
        return options.learnerInTenant === false ? [] : [{ id: LEARNER }];
      }),
      comm_recipient_relationships: {
        findFirst: jest.fn(async (args: { where: Where }) => {
          await tick();
          return rows.find((row) => matches(row, args.where)) ?? null;
        }),
        create: jest.fn(async (args: { data: Record<string, unknown> }) => {
          await tick();
          const row = {
            id: `link-${rows.length + 1}`,
            effective_to: null,
            ...args.data,
          };
          rows.push(row);
          return row;
        }),
      },
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    return { tx, release: () => releaseOwn() };
  }

  const prisma = {
    $transaction: jest.fn(async (fn: (client: unknown) => unknown) => {
      const { tx, release } = newTx();
      txs.push(tx);
      try {
        return await fn(tx);
      } finally {
        // Commit or rollback releases the learner row lock.
        release();
      }
    }),
    students: { findFirst: jest.fn(async () => ({ id: LEARNER })) },
    guardians: { findFirst: jest.fn(async () => ({ id: GUARDIAN })) },
  };
  const service = new RecipientLinkService(prisma as never);
  return { service, rows, txs, lockOrder };
}

const establish = (intent: string) => ({
  intent_id: intent,
  learner_ref: LEARNER,
  person_ref: GUARDIAN,
  purpose: 'guardian_messaging' as const,
  effective_from: FROM,
});

describe('BP-COMMS-RECIPIENT-LINK-AC-001: concurrent establishes give exactly one relationship', () => {
  it('serializes two concurrent establishes for one learner, person and purpose', async () => {
    const { service, rows } = concurrentHarness();

    const outcomes = await Promise.allSettled([
      service.establish(TENANT, ACTOR, ALL_SCHOOLS, establish(FIRST_INTENT)),
      service.establish(TENANT, ACTOR, ALL_SCHOOLS, establish(SECOND_INTENT)),
    ]);

    const fulfilled = outcomes.filter((o) => o.status === 'fulfilled');
    const rejected = outcomes.filter(
      (o): o is PromiseRejectedResult => o.status === 'rejected',
    );
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toBeInstanceOf(ConflictException);
    expect(rejected[0].reason.message).toBe('RECIPIENT_LINK_OVERLAP');
    expect(rows).toHaveLength(1);
  });

  it('takes the learner row lock before the overlap check inside the transaction', async () => {
    const { service, txs, lockOrder } = concurrentHarness();

    await service.establish(
      TENANT,
      ACTOR,
      ALL_SCHOOLS,
      establish(FIRST_INTENT),
    );

    const [tx] = txs;
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(lockOrder).toEqual(['locked']);
    const lockCall = tx.$queryRaw.mock.invocationCallOrder[0];
    const overlapCall =
      tx.comm_recipient_relationships.findFirst.mock.invocationCallOrder[0];
    expect(lockCall).toBeLessThan(overlapCall);
  });

  it('refuses a learner whose row is not in the tenant before any relationship write', async () => {
    const { service, txs, rows } = concurrentHarness({
      learnerInTenant: false,
    });

    await expect(
      service.establish(TENANT, ACTOR, ALL_SCHOOLS, establish(FIRST_INTENT)),
    ).rejects.toThrow('Recipient relationship learner is unavailable');
    expect(txs[0].comm_recipient_relationships.create).not.toHaveBeenCalled();
    expect(rows).toHaveLength(0);
  });
});
