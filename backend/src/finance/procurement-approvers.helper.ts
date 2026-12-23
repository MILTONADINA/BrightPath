import { ForbiddenException } from '@nestjs/common';
import type { NamedApproverService } from '../approver-grants/named-approver.service';
import type { ProcurementApproverPort } from './procurement-governance-contract.helper';

/**
 * Feature 19 FR-031-AC-5/AC-6: the procurement approver port over the school's
 * named approvers. Publication writes on the answer, so it asks through the
 * in-transaction form (feature 30 FR-033). Its 403 means "not this person";
 * the caller answers with its own approver-required refusal. Any other error
 * stops the publication.
 */
export function schoolNamedProcurementApprovers(
  named: Pick<NamedApproverService, 'requireNamedApproverInTransaction'>,
): ProcurementApproverPort {
  return {
    async isNamedApprover(schoolId, family, personId, { tx, tenantId }) {
      try {
        await named.requireNamedApproverInTransaction(
          tx,
          tenantId,
          schoolId,
          family,
          personId,
        );
        return true;
      } catch (error: unknown) {
        if (error instanceof ForbiddenException) return false;
        throw error;
      }
    },
  };
}
