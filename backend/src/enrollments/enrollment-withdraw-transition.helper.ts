import type { PrismaService } from '../prisma/prisma.service';
import type { AuditService } from '../audit/audit.service';
import { applyActiveTransition } from './enrollment-status-guard';
import { auditStatus } from './enrollment-status-audit.helper';
import {
  WITHDRAW_RULE_SET_VERSION,
  withdrawalTransferDetails,
} from './enrollment-withdraw-effective-date.helper';

/**
 * Withdrawal of one active enrolment (BP-PROGRESSION-WITHDRAW-001). The reason,
 * the effective day and the intent id are all required and all go into the
 * status audit row, which commits with the status change (INV-VERIFY-068).
 *
 * R86 state-machine: status-guarded compare-and-set so a terminal
 * (withdrawn/completed/transferred) enrolment cannot be re-withdrawn.
 */
export async function withdrawEnrollmentRow(
  prisma: PrismaService,
  audit: AuditService,
  tenantId: string,
  id: string,
  input: { reason: string; effective_date: string; intent_id: string },
  actorId: string | null,
) {
  const transferDetails = await withdrawalTransferDetails(
    prisma,
    tenantId,
    input.reason,
    input.effective_date,
  );
  return prisma.$transaction(async (tx) => {
    const row = await applyActiveTransition(tx, tenantId, id, {
      status: 'withdrawn',
      transfer_details: transferDetails,
    });
    await auditStatus(audit, tx, tenantId, id, 'withdrawn', actorId, {
      reason: input.reason,
      effective_date: input.effective_date,
      policy_version: WITHDRAW_RULE_SET_VERSION,
      intent_id: input.intent_id,
    });
    return row;
  });
}
