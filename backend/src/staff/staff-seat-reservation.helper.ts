import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { QuotaCounterKey } from '../entitlements/quota-counter-key';
import { seatLimitDenial } from '../entitlements/tenant-seat-quota.helper';
import { QuotaReservationService } from '../tenancy-lifecycle/quota-reservation.service';
import {
  type BackendProvisioningSaga,
  compensateBackendProvisioningSaga,
} from '../common/provisioning-saga.helper';
import {
  staffSeatIntent,
  staffSeatOutcomeProof,
} from '../tenancy-lifecycle/quota-reservation-reconcile.helper';

const STAFF = QuotaCounterKey.MAX_STAFF;

/**
 * Feature 36 FR-002 for the staff creation sink when it carries an external
 * effect (the provider Auth invite in StaffCoreService.create).
 *
 * 1. `holdBeforeInvite` reserves one staff seat in its own committed
 *    transaction, under the tenant row lock, BEFORE the invite is sent. A
 *    denial sends no invite. The intent is the provisioning saga id, so a
 *    resumed saga reuses its own hold instead of taking a second seat.
 * 2. `createStaffDatabaseRows(..., seatReservationId)` commits that hold in
 *    the transaction that INSERTs the staff row.
 * 3. If the attempt fails, `settleAfterFailure` releases the seat only when
 *    the durable saga proves the effect did not happen (stage `failed`). Any
 *    ambiguous outcome (invite response lost, Auth rollback unconfirmed)
 *    keeps the hold, so the seat cannot be handed to another creation.
 */
@Injectable()
export class StaffSeatReservation {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reservations: QuotaReservationService,
  ) {}

  async holdBeforeInvite(tenantId: string, sagaId: string): Promise<string> {
    const row = await this.reservations.reserve(
      tenantId,
      STAFF,
      1,
      staffSeatIntent(sagaId),
      seatLimitDenial(STAFF),
    );
    if (row.state !== 'held') {
      throw new DomainException(
        ErrorCode.LIFECYCLE_INTENT_CONFLICT,
        'The staff seat for this provisioning attempt is already settled',
      );
    }
    return row.id;
  }

  /**
   * Hold the seat before the invite. A denial closes the saga with a no-op
   * compensation (no provider effect was sent) and is rethrown.
   */
  async holdOrCloseSaga(
    tenantId: string,
    saga: BackendProvisioningSaga,
  ): Promise<string> {
    try {
      return await this.holdBeforeInvite(tenantId, saga.id);
    } catch (error) {
      await compensateBackendProvisioningSaga(
        this.prisma,
        saga,
        async () => {},
      );
      throw error;
    }
  }

  /** Run the provider effect; on failure settle from saga proof, then rethrow. */
  async guardEffect<T>(
    tenantId: string,
    reservationId: string,
    sagaId: string,
    effect: () => Promise<T>,
  ): Promise<T> {
    try {
      return await effect();
    } catch (error) {
      await this.settleQuietly(tenantId, reservationId, sagaId);
      throw error;
    }
  }

  /** settleAfterFailure that never masks the caller's error; a failure keeps the hold. */
  async settleQuietly(
    tenantId: string,
    reservationId: string,
    sagaId: string,
  ): Promise<void> {
    await this.settleAfterFailure(tenantId, reservationId, sagaId).catch(
      () => 'held',
    );
  }

  /** Release only on proof that the effect did not happen; otherwise hold. */
  async settleAfterFailure(
    tenantId: string,
    reservationId: string,
    sagaId: string,
  ): Promise<'released' | 'committed' | 'held'> {
    const proof = await staffSeatOutcomeProof(this.prisma, tenantId, sagaId);
    if (proof.kind === 'indeterminate') return 'held';
    const settled = await this.reservations.recordOutcome(
      tenantId,
      reservationId,
      proof,
    );
    if (settled?.state === 'released') return 'released';
    if (settled?.state === 'committed') return 'committed';
    return 'held';
  }
}
