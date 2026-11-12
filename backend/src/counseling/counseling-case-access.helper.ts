import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import {
  categoryOfOperation,
  counselingAuditFact,
  CounselingAuditCategory,
} from './counseling-audit-fact.helper';
import { CounselingCapabilityService } from './counseling-capability.service';

export type CaseAccessDb = Pick<
  Prisma.TransactionClient,
  'counseling_cases' | 'counseling_case_assignments'
>;

export interface CaseAccessDeps {
  capability: CounselingCapabilityService;
  audit: AuditService;
}

export interface CaseAccessCall {
  tenantId: string;
  actorId: string;
  caseId: string;
  /** The capability the operation requires; never a role label. */
  capability: string;
  /** Closed operation id written to the denial audit fact. */
  operation: string;
  /** Defaults to true. A decider needs the capability, not an assignment. */
  requireAssignment?: boolean;
  /** The partition of the denial fact; derived from the operation when absent. */
  category?: CounselingAuditCategory;
}

/**
 * Resolves the case the caller may act on (FR-007). Authority is the explicit
 * capability plus a current assignment to that case in the case's own school.
 * The case is looked up tenant-scoped first, and every refusal (absent case,
 * foreign tenant, missing capability, no current assignment) returns the same
 * existence-hiding 404 with no identifiers, so a foreign id is indistinguishable
 * from an absent one. The denial audit fact (FR-008) carries category, scope,
 * purpose (the capability) and operation only: no case, learner or content.
 */
export async function requireCaseAccess(
  db: CaseAccessDb,
  deps: CaseAccessDeps,
  call: CaseAccessCall,
): Promise<{ id: string; organization_id: string }> {
  const found = await db.counseling_cases.findFirst({
    where: { tenant_id: call.tenantId, id: call.caseId },
    select: { id: true, organization_id: true },
  });
  const granted = found
    ? await deps.capability.has(
        call.tenantId,
        found.organization_id,
        call.actorId,
        call.capability,
      )
    : false;
  const assignment =
    found && granted && call.requireAssignment !== false
      ? await db.counseling_case_assignments.findFirst({
          where: {
            tenant_id: call.tenantId,
            organization_id: found.organization_id,
            case_id: found.id,
            professional_principal_id: call.actorId,
            effective_to: null,
          },
          select: { id: true },
        })
      : null;
  const assignmentOk = call.requireAssignment === false || assignment !== null;
  if (!found || !granted || !assignmentOk) {
    deps.audit.log({
      tenantId: call.tenantId,
      userId: call.actorId,
      action: 'READ',
      resourceType: 'CounselingCase',
      changes: counselingAuditFact({
        category: call.category ?? categoryOfOperation(call.operation),
        scope: 'case_denied',
        purpose: call.capability,
        operation: call.operation,
      }),
    });
    throw new NotFoundException({
      statusCode: 404,
      error: 'Not Found',
      code: ErrorCode.COUNSELING_CASE_NOT_FOUND,
      message: 'Counseling case not found.',
    });
  }
  return found;
}
