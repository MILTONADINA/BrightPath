/**
 * Feature 36 FR-002 (BP-QUOTA-RESERVATION-001, BP-QUOTA-RESERVATION-AC-001):
 * with one remaining unit exactly one concurrent reservation succeeds; an
 * ambiguous external effect keeps its reservation until outcome proof.
 */
import { ErrorCode } from '../common/errors/error-codes';
import { QuotaCounterKey } from '../entitlements/quota-counter-key';
import { QuotaReservationService } from './quota-reservation.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const STUDENTS = QuotaCounterKey.MAX_STUDENTS;

/**
 * Shared "database" with a tenant-row lock: each transaction that runs the
 * FOR UPDATE read waits for the previous holder to commit, as Postgres does
 * across Vercel instances.
 */
function makeSharedDb(cap: number | null, liveStudents: number) {
  const reservations: any[] = [];
  let lockTail: Promise<void> = Promise.resolve();
  const transaction = async (fn: (tx: any) => Promise<unknown>) => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let acquired = false;
    const tx: any = {
      $queryRaw: jest.fn(async () => {
        const previous = lockTail;
        lockTail = previous.then(() => held);
        await previous;
        acquired = true;
        return [{ max_students: cap, max_staff: cap }];
      }),
      students: { count: jest.fn().mockResolvedValue(liveStudents) },
      staff: { count: jest.fn().mockResolvedValue(0) },
      quota_reservations: {
        findUnique: jest.fn(({ where }) =>
          Promise.resolve(
            reservations.find(
              (r) => r.intent_id === where.tenant_id_intent_id.intent_id,
            ) ?? null,
          ),
        ),
        aggregate: jest.fn(({ where }) =>
          Promise.resolve({
            _sum: {
              units:
                reservations
                  .filter(
                    (r) =>
                      r.counter_key === where.counter_key &&
                      r.state === where.state,
                  )
                  .reduce((n, r) => n + r.units, 0) || null,
            },
          }),
        ),
        create: jest.fn(({ data }) => {
          const row = { id: `res-${reservations.length + 1}`, ...data };
          reservations.push(row);
          return Promise.resolve(row);
        }),
      },
    };
    try {
      return await fn(tx);
    } finally {
      if (acquired) release();
    }
  };
  const prisma: any = {
    $transaction: transaction,
    quota_reservations: {
      findFirst: jest.fn(({ where }) =>
        Promise.resolve(reservations.find((r) => r.id === where.id) ?? null),
      ),
      updateMany: jest.fn(({ where, data }) => {
        const row = reservations.find(
          (r) => r.id === where.id && r.state === where.state,
        );
        if (!row) return Promise.resolve({ count: 0 });
        Object.assign(row, data);
        return Promise.resolve({ count: 1 });
      }),
    },
  };
  return { prisma, reservations };
}

describe('FR-002 atomic quota reservation across instances', () => {
  it('BP-QUOTA-RESERVATION-001 FR-002: two instances racing for the last unit: exactly one wins, the other is denied', async () => {
    const db = makeSharedDb(10, 9);
    const instanceA = new QuotaReservationService(db.prisma);
    const instanceB = new QuotaReservationService(db.prisma);
    const results = await Promise.allSettled([
      instanceA.reserve(TENANT, STUDENTS, 1, 'a'),
      instanceB.reserve(TENANT, STUDENTS, 1, 'b'),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const denied = results.find(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult;
    expect(denied.reason).toMatchObject({ code: ErrorCode.QUOTA_EXCEEDED });
    expect(db.reservations).toHaveLength(1);
  });

  it('BP-QUOTA-RESERVATION-001 FR-002: an ambiguous effect keeps the winner reservation held, so the unit stays taken', async () => {
    const db = makeSharedDb(10, 9);
    const svc = new QuotaReservationService(db.prisma);
    const won = await svc.reserve(TENANT, STUDENTS, 1, 'a');
    await expect(
      svc.recordOutcome(TENANT, won.id, { kind: 'indeterminate' }),
    ).rejects.toMatchObject({
      code: ErrorCode.QUOTA_RESERVATION_OUTCOME_REQUIRED,
    });
    expect(db.reservations[0].state).toBe('held');
    await expect(svc.reserve(TENANT, STUDENTS, 1, 'c')).rejects.toMatchObject({
      code: ErrorCode.QUOTA_EXCEEDED,
    });
  });

  it('BP-QUOTA-RESERVATION-001 FR-002: proof the effect did not happen releases the unit; a replayed proof changes nothing', async () => {
    const db = makeSharedDb(10, 9);
    const svc = new QuotaReservationService(db.prisma);
    const won = await svc.reserve(TENANT, STUDENTS, 1, 'a');
    const released = await svc.recordOutcome(TENANT, won.id, {
      kind: 'not_effected',
      proof_ref: 'provider-receipt-1',
    });
    expect(released).toMatchObject({
      state: 'released',
      outcome_ref: 'provider-receipt-1',
    });
    const again = await svc.recordOutcome(TENANT, won.id, {
      kind: 'effected',
      proof_ref: 'late',
    });
    expect(again).toMatchObject({ state: 'released' });
    await expect(svc.reserve(TENANT, STUDENTS, 1, 'd')).resolves.toMatchObject({
      state: 'held',
    });
  });

  it('BP-QUOTA-RESERVATION-001 FR-002: a lost response replays the same reservation', async () => {
    const db = makeSharedDb(10, 9);
    const svc = new QuotaReservationService(db.prisma);
    const first = await svc.reserve(TENANT, STUDENTS, 1, 'a');
    await expect(svc.reserve(TENANT, STUDENTS, 1, 'a')).resolves.toMatchObject({
      id: first.id,
    });
    expect(db.reservations).toHaveLength(1);
  });

  it('BP-QUOTA-RESERVATION-001 FR-002: a cap of 0 denies and a NULL cap (not configured) does not divide or widen', async () => {
    await expect(
      new QuotaReservationService(makeSharedDb(0, 0).prisma).reserve(
        TENANT,
        STUDENTS,
        1,
        'z',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.QUOTA_EXCEEDED });
    await expect(
      new QuotaReservationService(makeSharedDb(null, 500).prisma).reserve(
        TENANT,
        STUDENTS,
        1,
        'n',
      ),
    ).resolves.toMatchObject({ state: 'held' });
  });
});
