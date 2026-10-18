import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveTenantCalendarDateInput,
  resolveTenantLocalDate,
} from '../common/tenant-timezone.util';
import { applyActiveTransition } from './enrollment-status-guard';
import { EnrollmentUpdateInput } from './enrollment-update-input';

export async function applyEnrollmentUpdate(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  updates: EnrollmentUpdateInput,
  existing: unknown,
) {
  // R86 state-machine: the generic PATCH could otherwise re-stamp a terminal
  // (withdrawn/completed/transferred) enrolment back to an active status,
  // bypassing the compare-and-set that withdraw/transfer/complete enforce.
  // Route any status change through the same status-scoped claim so a
  // terminal→active revive matches 0 rows → 409. Non-status field updates
  // (none today, but future-proof) stay a plain in-tenant update.
  const hasWithdrawalDetails =
    updates.withdrawal_date !== undefined ||
    updates.withdrawal_reason !== undefined;
  if (hasWithdrawalDetails && updates.status !== 'withdrawn') {
    throw new BadRequestException(
      'Withdrawal details require status withdrawn',
    );
  }
  if (updates.status !== undefined) {
    // A transferred row without a target enrollment or transfer_details
    // orphans the student. Only the atomic /transfer route may set this state.
    if (updates.status === 'transferred') {
      throw new BadRequestException('Use the enrollment transfer endpoint');
    }
    if (updates.status === 'completed') {
      return applyActiveTransition(prisma, tenantId, id, {
        status: 'completed',
        completion_date: new Date(
          await resolveTenantLocalDate(prisma, tenantId),
        ),
      });
    }
    if (updates.status === 'withdrawn') {
      const withdrawnAt = updates.withdrawal_date
        ? (
            await resolveTenantCalendarDateInput(
              prisma,
              tenantId,
              updates.withdrawal_date,
            )
          ).toISOString()
        : new Date().toISOString();
      // The portal uses this PATCH path for withdrawal. Persist its optional
      // reason/date instead of returning 200 while silently discarding them.
      return applyActiveTransition(prisma, tenantId, id, {
        status: 'withdrawn',
        transfer_details: {
          withdrawal_reason: updates.withdrawal_reason ?? 'Not specified',
          withdrawn_at: withdrawnAt,
        },
      });
    }
    return applyActiveTransition(prisma, tenantId, id, {
      status: updates.status,
    });
  }
  return existing;
}
