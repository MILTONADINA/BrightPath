import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  CaseAssignmentDto,
  CaseSummaryDto,
  OpenCaseDto,
  ReassignCaseDto,
} from './dto/case-open.dto';
import { counselingAuditFact } from './counseling-audit-fact.helper';
import { COUNSELING_CAPABILITY } from './counseling-capability.service';

export type CaseOpenDb = Pick<Prisma.TransactionClient, 'staff'>;

/** Digest of an open request: the referral and the assignee. */
export function openCaseDigest(referralId: string, dto: OpenCaseDto): string {
  return createHash('sha256')
    .update(JSON.stringify([referralId, dto.assignee_principal_id]))
    .digest('hex');
}

/** Digest of a reassignment: the case and every effect-defining field. */
export function reassignDigest(caseId: string, dto: ReassignCaseDto): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        caseId,
        dto.from_principal_id,
        dto.to_principal_id,
        dto.reason_code,
      ]),
    )
    .digest('hex');
}

/** The assignee must be a staff member of the case's own school (ADR-006). */
export async function isStaffInSchool(
  db: CaseOpenDb,
  tenantId: string,
  organizationId: string,
  principalId: string,
): Promise<boolean> {
  const staff = await db.staff.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      user_id: principalId,
    },
    select: { id: true },
  });
  return staff !== null;
}

/** Denial audit for an open: scope and operation only, no case or learner ids. */
export function caseOpenDenied(
  actor: { tenantId: string; actorId: string },
  operation: string,
) {
  return {
    tenantId: actor.tenantId,
    userId: actor.actorId,
    action: 'READ' as const,
    resourceType: 'CounselingCase',
    changes: counselingAuditFact({
      category: 'case',
      scope: 'case_open_denied',
      purpose: COUNSELING_CAPABILITY.CASE_OPEN,
      operation: operation,
    }),
  };
}

export function assigneeNotInSchool(): DomainException {
  return new DomainException(
    ErrorCode.COUNSELING_ASSIGNEE_NOT_IN_SCHOOL,
    'The assignee is not a staff member of this school.',
  );
}

export function toCaseSummary(row: {
  id: string;
  referral_id: string;
  lifecycle_state: string;
}): CaseSummaryDto {
  return {
    id: row.id,
    referral_id: row.referral_id,
    state: row.lifecycle_state,
  };
}

export function toAssignmentDto(row: {
  id: string;
  case_id: string;
  professional_principal_id: string;
  effective_from: Date;
}): CaseAssignmentDto {
  return {
    id: row.id,
    case_id: row.case_id,
    professional_principal_id: row.professional_principal_id,
    effective_from: row.effective_from.toISOString(),
  };
}
