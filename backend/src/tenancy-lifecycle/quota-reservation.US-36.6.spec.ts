/**
 * Feature 36 US-36.6 (BP-QUOTA-RESERVATION-AC-001, SC-002): one remaining unit,
 * two instances: exactly one reservation wins; an ambiguous external effect
 * keeps the winner's reservation until outcome proof. Each property is also
 * run under a named mutation that must make it fail.
 */
import { ErrorCode } from '../common/errors/error-codes';
import { QuotaCounterKey } from '../entitlements/quota-counter-key';
import * as quotaHelper from './quota-reservation.helper';
import { QuotaReservationService } from './quota-reservation.service';
import { makeQuotaDb, TENANT_A, TENANT_B } from './testing/two-tenant.fixture';

const STUDENTS = QuotaCounterKey.MAX_STUDENTS;
const outcomeCode = (p: Promise<unknown>) =>
  p.then(
    () => 'won',
    (e: any) => e.code,
  );

afterEach(() => jest.restoreAllMocks());

async function lastUnitRace(noRowLock = false) {
  const db = makeQuotaDb(
    { [TENANT_A]: 10, [TENANT_B]: 10 },
    { [TENANT_A]: 9, [TENANT_B]: 9 },
    noRowLock,
  );
  const instance1 = new QuotaReservationService(db.prisma);
  const instance2 = new QuotaReservationService(db.prisma);
  const outcomes = await Promise.all([
    outcomeCode(instance1.reserve(TENANT_A, STUDENTS, 1, 'intent-instance-1')),
    outcomeCode(instance2.reserve(TENANT_A, STUDENTS, 1, 'intent-instance-2')),
  ]);
  return { db, instance1, outcomes };
}

const singleWinner = (outcomes: string[]) =>
  outcomes.filter((o) => o === 'won').length === 1 &&
  outcomes.filter((o) => o === ErrorCode.QUOTA_EXCEEDED).length === 1;

async function ambiguousEffectRetainsHolds() {
  const { db, instance1, outcomes } = await lastUnitRace();
  if (!singleWinner(outcomes)) return false;
  const winner = db.reservations.find((r) => r.state === 'held')!;
  const ambiguous = await outcomeCode(
    instance1.recordOutcome(TENANT_A, winner.id, { kind: 'indeterminate' }),
  );
  const stillHeld =
    db.reservations.find((r) => r.id === winner.id)?.state === 'held';
  const third = await outcomeCode(
    instance1.reserve(TENANT_A, STUDENTS, 1, 'intent-after-ambiguous'),
  );
  return (
    ambiguous === ErrorCode.QUOTA_RESERVATION_OUTCOME_REQUIRED &&
    stillHeld &&
    third === ErrorCode.QUOTA_EXCEEDED
  );
}

describe('US-36.6 quota reservation across two instances', () => {
  it('BP-QUOTA-RESERVATION-AC-001: one remaining unit, two instances, exactly one winner', async () => {
    const { outcomes } = await lastUnitRace();
    expect(singleWinner(outcomes)).toBe(true);
  });

  it('SC-002: the single-winner property holds over 1,000 races', async () => {
    const admittedTwice: string[] = [];
    for (let run = 0; run < 1000; run += 1) {
      const { outcomes } = await lastUnitRace();
      if (!singleWinner(outcomes))
        admittedTwice.push(`run ${run} admitted ${outcomes.join(',')}`);
    }
    expect(admittedTwice).toEqual([]);
  });

  it('MUTATION removing the tenant row lock lets both instances win', async () => {
    const { outcomes } = await lastUnitRace(true);
    expect(singleWinner(outcomes)).toBe(false);
  });

  it('an ambiguous external effect retains the reservation until outcome proof', async () => {
    await expect(ambiguousEffectRetainsHolds()).resolves.toBe(true);
  });

  it('MUTATION releasing on an indeterminate outcome makes the retention case fail', async () => {
    jest.spyOn(quotaHelper, 'nextReservationState').mockReturnValue('released');
    await expect(ambiguousEffectRetainsHolds()).resolves.toBe(false);
  });

  it('outcome proof releases the hold; the freed unit is then available once', async () => {
    const { db, instance1 } = await lastUnitRace();
    const winner = db.reservations.find((r) => r.state === 'held')!;
    await instance1.recordOutcome(TENANT_A, winner.id, {
      kind: 'not_effected',
      proof_ref: 'provider-void-1',
    });
    await expect(
      outcomeCode(
        instance1.reserve(TENANT_A, STUDENTS, 1, 'intent-after-release'),
      ),
    ).resolves.toBe('won');
  });

  it('a lost response replays the same reservation; the other tenant is unaffected', async () => {
    const { db, instance1 } = await lastUnitRace();
    const winner = db.reservations.find((r) => r.state === 'held')!;
    const replay = await instance1.reserve(
      TENANT_A,
      STUDENTS,
      1,
      winner.intent_id,
    );
    expect(replay.id).toBe(winner.id);
    await expect(
      outcomeCode(instance1.reserve(TENANT_B, STUDENTS, 1, 'intent-b-1')),
    ).resolves.toBe('won');
    await expect(
      outcomeCode(
        instance1.recordOutcome(TENANT_B, winner.id, {
          kind: 'effected',
          proof_ref: 'x',
        }),
      ),
    ).resolves.toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });
});
