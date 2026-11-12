import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { QuotaCounterKey } from '../entitlements/quota-counter-key';
import { seatLimitDenial } from '../entitlements/tenant-seat-quota.helper';
import { QuotaReservationService } from '../tenancy-lifecycle/quota-reservation.service';

const STUDENTS = QuotaCounterKey.MAX_STUDENTS;

/** A student seat held inside the creation transaction, committed with its row. */
export interface HeldStudentSeat {
  reservationId: string;
  commit(studentId: string): Promise<void>;
}

/**
 * Feature 36 FR-002 for the canonical student creation sink
 * (StudentsMutationsService.create). The seat is reserved before INSERT, in
 * the sink's own transaction and under the tenant row lock, and committed in
 * that same transaction once the student row exists. Nothing in the sink has
 * an external effect, so a rollback removes the hold together with the row;
 * no student reservation can be left held by this path.
 *
 * Each call uses a fresh intent: a serializable retry reruns in a new
 * transaction after the earlier one rolled back, so the intent never replays.
 */
@Injectable()
export class StudentSeatReservation {
  constructor(private readonly reservations: QuotaReservationService) {}

  async hold(
    tx: Prisma.TransactionClient,
    tenantId: string,
  ): Promise<HeldStudentSeat> {
    const held = await this.reservations.reserveInTransaction(
      tx,
      tenantId,
      STUDENTS,
      1,
      `student-seat:${randomUUID()}`,
      seatLimitDenial(STUDENTS),
    );
    return {
      reservationId: held.id,
      commit: (studentId: string) =>
        this.reservations.commitInTransaction(
          tx,
          tenantId,
          STUDENTS,
          held.id,
          `student:${studentId}`,
          { tenantLocked: true },
        ),
    };
  }
}
