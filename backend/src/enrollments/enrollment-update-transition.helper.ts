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
import {
  resolveWithdrawEffectiveDate,
  WITHDRAW_RULE_SET_VERSION,
} from './enrollment-withdraw-effective-date.helper';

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
      // FR-009: the PATCH withdrawal binds the same effective day, reason,
      // policy version and intent id as the dedicated withdraw routes. The DTO
      // requires the day and intent; the helper refuses them again so no caller
      // can reach the write without them.
      if (
        updates.withdrawal_date === undefined ||
        updates.intent_id === undefined
      ) {
        throw new BadRequestException(
          'effective_date and intent_id are required for withdrawal',
        );
      }
      if (
        updates.withdrawal_reason === undefined ||
        updates.withdrawal_reason.trim() === ''
      ) {
        throw new BadRequestException(
          'withdrawal_reason is required for withdrawal',
        );
      }
      const reason = updates.withdrawal_reason;
      // The PATCH date may still arrive as a dated instant with an offset; the
      // withdrawal records the tenant-local calendar day it names, then applies
      // the same no-future rule as the dedicated withdraw route.
      const day = (
        await resolveTenantCalendarDateInput(
          prisma,
          tenantId,
          updates.withdrawal_date,
        )
      )
        .toISOString()
        .slice(0, 10);
      const effectiveDate = await resolveWithdrawEffectiveDate(
        prisma,
        tenantId,
        day,
      );
      return applyAuditedStatusTransition(prisma, audit, {
        ...audited,
        data: {
          status: 'withdrawn',
          transfer_details: {
            withdrawal_reason: reason,
            withdrawn_at: new Date(
              `${effectiveDate}T00:00:00.000Z`,
            ).toISOString(),
            withdrawal_effective_date: effectiveDate,
          },
        },
        detail: {
          reason,
          effective_date: effectiveDate,
          policy_version: WITHDRAW_RULE_SET_VERSION,
          intent_id: updates.intent_id,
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
