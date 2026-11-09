import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { EnrollmentsQueryService } from './enrollments-query.service';
import type { AuditService } from '../audit/audit.service';
import {
  resolveTenantCalendarDateInput,
  resolveTenantLocalDate,
} from '../common/tenant-timezone.util';
import { applyAuditedStatusTransition } from './enrollment-status-audit.helper';
import { EnrollmentUpdateInput } from './enrollment-update-input';

export async function applyEnrollmentUpdate(
  prisma: PrismaService,
  querySvc: EnrollmentsQueryService,
  tenantId: string,
  id: string,
  updates: EnrollmentUpdateInput,
  audit: AuditService,
  actorId: string | null,
) {
  const existing = await querySvc.verifyEnrollmentOwnership(id, tenantId);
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
    const audited = { tenantId, actorId, id, status: updates.status };
    if (updates.status === 'completed') {
      return applyAuditedStatusTransition(prisma, audit, {
        ...audited,
        data: {
          status: 'completed',
          completion_date: new Date(
            await resolveTenantLocalDate(prisma, tenantId),
          ),
        },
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
      return applyAuditedStatusTransition(prisma, audit, {
        ...audited,
        data: {
          status: 'withdrawn',
          transfer_details: {
            withdrawal_reason: updates.withdrawal_reason ?? 'Not specified',
            withdrawn_at: withdrawnAt,
          },
        },
      });
    }
    return applyAuditedStatusTransition(prisma, audit, {
      ...audited,
      data: { status: updates.status },
    });
  }
  return existing;
}
