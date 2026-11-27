import { GUARDS_METADATA } from '@nestjs/common/constants';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AdmissionsCapacityController } from './admissions-capacity.controller';
import { AdmissionsIdempotencyKeyGuard } from './admissions-idempotency-key.guard';
import {
  ADMISSIONS_ROW_KEY,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import {
  ACTOR,
  build,
  codeOf,
  dto,
  EXPIRES_AT,
  offerId,
  OTHER_SCHOOL,
  requestAs,
  SCHOOL,
  TENANT,
} from './testing/admissions-capacity.spec-helper';

// BP-ADMISSION-CAPACITY-RESERVE-001 (FR-005, features/feature-04-admissions.md).
// Drives the real controller and service against an in-memory Prisma double that
// honours where clauses, the migration's partial unique indexes (P2002) and
// transaction rollback. Capacity is the count of active slots, never a counter.

describe('BP-ADMISSION-CAPACITY-RESERVE-001 (FR-005)', () => {
  it('reserves the lowest free slot of the latest capacity version, audited in the same transaction', async () => {
    const { controller, double, audit } = await build({ capacity: 2 });

    const result = await controller.reserve(
      requestAs(TENANT),
      offerId(1),
      dto(),
    );

    expect(result).toMatchObject({
      offer_id: offerId(1),
      slot_no: 1,
      state: 'RESERVED',
      capacity_version_id: 'capacity-v2',
      expires_at: EXPIRES_AT,
    });
    expect(double.tables.admission_capacity_reservations).toHaveLength(1);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: ACTOR,
        action: 'CREATE',
        resourceType: 'AdmissionCapacityReservation',
        schoolId: SCHOOL,
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
  });

  it('lets exactly one of two concurrent candidates take the last place', async () => {
    const { controller, double } = await build({ capacity: 1, offers: 2 });

    const outcomes = await Promise.allSettled([
      controller.reserve(
        requestAs(TENANT),
        offerId(1),
        dto({ intent_id: 'intent-capacity-race-1' }),
      ),
      controller.reserve(
        requestAs(TENANT),
        offerId(2),
        dto({ intent_id: 'intent-capacity-race-2' }),
      ),
    ]);

    const rejected = outcomes.filter(
      (outcome) => outcome.status === 'rejected',
    );
    expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(codeOf((rejected[0] as PromiseRejectedResult).reason)).toBe(
      ErrorCode.ADMISSIONS_CAPACITY_EXHAUSTED,
    );
    expect(double.tables.admission_capacity_reservations).toHaveLength(1);
  });

  it('never reserves more places than the published capacity', async () => {
    const { controller, double } = await build({ capacity: 2, offers: 3 });

    for (const n of [1, 2]) {
      await controller.reserve(
        requestAs(TENANT),
        offerId(n),
        dto({ intent_id: `intent-capacity-fill-${n}` }),
      );
    }
    const third = await controller
      .reserve(
        requestAs(TENANT),
        offerId(3),
        dto({ intent_id: 'intent-capacity-fill-3' }),
      )
      .catch((error: unknown) => error);

    expect(codeOf(third)).toBe(ErrorCode.ADMISSIONS_CAPACITY_EXHAUSTED);
    const slots = double.tables.admission_capacity_reservations
      .map((row) => row.slot_no)
      .sort();
    expect(slots).toEqual([1, 2]);
  });

  it('refuses with a coded error while no capacity is published', async () => {
    const { controller, double } = await build({ capacity: null });

    const error = await controller
      .reserve(requestAs(TENANT), offerId(1), dto())
      .catch((caught: unknown) => caught);

    expect(codeOf(error)).toBe(ErrorCode.ADMISSIONS_CAPACITY_NOT_CONFIGURED);
    expect(double.tables.admission_capacity_reservations).toHaveLength(0);
  });

  it('replays the original reservation for the same intent and refuses a changed body', async () => {
    const { controller, double, audit } = await build({ capacity: 2 });
    const first = await controller.reserve(
      requestAs(TENANT),
      offerId(1),
      dto(),
    );

    const replay = await controller.reserve(
      requestAs(TENANT),
      offerId(1),
      dto(),
    );
    const changed = await controller
      .reserve(
        requestAs(TENANT),
        offerId(1),
        dto({ period_id: '90000000-0000-0000-0000-00000000f0ff' }),
      )
      .catch((error: unknown) => error);

    expect(replay.id).toBe(first.id);
    expect(codeOf(changed)).toBe(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    );
    expect(double.tables.admission_capacity_reservations).toHaveLength(1);
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('refuses a second reservation for an offer that already holds a place', async () => {
    const { controller, double } = await build({ capacity: 2 });
    await controller.reserve(requestAs(TENANT), offerId(1), dto());

    const error = await controller
      .reserve(
        requestAs(TENANT),
        offerId(1),
        dto({ intent_id: 'intent-capacity-second' }),
      )
      .catch((caught: unknown) => caught);

    expect(codeOf(error)).toBe(ErrorCode.ADMISSIONS_CAPACITY_ALREADY_RESERVED);
    expect(double.tables.admission_capacity_reservations).toHaveLength(1);
  });

  it('holds a place only for a current ISSUED offer', async () => {
    const { controller, double } = await build({
      capacity: 2,
      offerState: 'SUPERSEDED',
    });

    const error = await controller
      .reserve(requestAs(TENANT), offerId(1), dto())
      .catch((caught: unknown) => caught);

    expect(codeOf(error)).toBe(ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT);
    expect(double.tables.admission_capacity_reservations).toHaveLength(0);
  });

  it('answers an unknown offer and a foreign school with the same not-found', async () => {
    const { controller } = await build({ capacity: 2 });

    const unknown = await controller
      .reserve(requestAs(TENANT), '70000000-0000-0000-0000-0000000000ff', dto())
      .catch((error: unknown) => error);
    const foreign = await controller
      .reserve(
        requestAs(TENANT),
        offerId(1),
        dto({ organization_id: OTHER_SCHOOL }),
      )
      .catch((error: unknown) => error);

    expect(codeOf(unknown)).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(codeOf(foreign)).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect((foreign as DomainException).message).toBe(
      (unknown as DomainException).message,
    );
  });

  it('rolls the reservation back when the audit write fails', async () => {
    const { controller, double } = await build({
      capacity: 2,
      auditFails: true,
    });

    await expect(
      controller.reserve(requestAs(TENANT), offerId(1), dto()),
    ).rejects.toThrow('audit unavailable');
    expect(double.tables.admission_capacity_reservations).toHaveLength(0);
  });

  it('is gated by the release profile and the idempotency key, and metered 10 per minute', () => {
    const handler = AdmissionsCapacityController.prototype.reserve;

    expect(Reflect.getMetadata(ADMISSIONS_ROW_KEY, handler)).toBe(
      'BP-ADMISSION-CAPACITY-RESERVE-001',
    );
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', handler)).toBe(10);
    expect(Reflect.getMetadata('THROTTLER:TTLlong', handler)).toBe(60000);
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      AdmissionsCapacityController,
    ) as unknown[];
    expect(guards).toContain(AdmissionsReleaseGuard);
    expect(guards).toContain(AdmissionsIdempotencyKeyGuard);
  });
});
