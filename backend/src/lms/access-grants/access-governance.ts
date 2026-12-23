import { LMS_APPROVER_FAMILIES } from '../lms-approver-families';
import type { ApproverFamily } from '../../approver-grants/approver-families';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { lockSchoolGrants } from '../../auth/role-grants/role-grant-rules.helper';
import { sameLmsId } from '../lms-canonical-id';

export type AccessFamily = 'lms_guardian_material' | 'lms_accommodation';
export interface AccessActor {
  tenantId: string;
  organizationId: string;
  userId: string;
}
export interface NamedApproverPort {
  /** With a transaction, revalidate/lock durable grants in THAT transaction. */
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: ApproverFamily,
    personId: string,
    transaction?: Prisma.TransactionClient,
  ): Promise<boolean>;
}
/** Bind a tenant-bound adapter at the authenticated boundary; never a role fallback. */
export const REFUSE_NAMED_APPROVER: NamedApproverPort = {
  isNamedApprover: () => Promise.resolve(false),
};
export interface AccessAdmissionPort {
  /** With a transaction, bind the admitted release's effect-time fence. */
  isAdmitted(
    actor: AccessActor,
    operation: string,
    transaction?: Prisma.TransactionClient,
  ): Promise<boolean>;
}
export const LMS_ACCESS_ADMISSION = Symbol('LMS_ACCESS_ADMISSION');
export const REFUSE_ACCESS_ADMISSION: AccessAdmissionPort = {
  isAdmitted: () => Promise.resolve(false),
};
export const accessScope = (actor: AccessActor) => ({
  tenant_id: actor.tenantId,
  organization_id: actor.organizationId,
});
export function unavailable(code: string): never {
  throw new ConflictException({
    code,
    message: 'This operation is not available.',
  });
}
export async function assertApprover(
  port: NamedApproverPort,
  actor: AccessActor,
  family: AccessFamily,
  subjectId: string,
  requestedBy: string,
  transaction?: Prisma.TransactionClient,
): Promise<void> {
  if (
    sameLmsId(actor.userId, subjectId) ||
    sameLmsId(actor.userId, requestedBy)
  ) {
    throw new ForbiddenException({ code: 'LMS.ACCESS.SELF_APPROVAL_DENIED' });
  }
  if (transaction) {
    // FR-009.b: the school lock is the first statement; every read follows it.
    await lockSchoolGrants(transaction, actor.tenantId, actor.organizationId);
    const school = await transaction.schools.findFirst({
      where: accessScope(actor),
      select: { id: true },
    });
    if (!school) unavailable('LMS.ACCESS.SCHOOL_NOT_FOUND');
    const drafter = await transaction.profiles.findFirst({
      where: {
        tenant_id: actor.tenantId,
        id: requestedBy,
        status: 'active',
        archived_at: null,
      },
      select: { id: true },
    });
    if (!drafter) unavailable('LMS.ACCESS.DRAFTER_NOT_FOUND');
  }
  if (
    !(await port.isNamedApprover(
      actor.organizationId,
      LMS_APPROVER_FAMILIES[family],
      actor.userId,
      transaction,
    ))
  ) {
    throw new ForbiddenException({
      code: 'LMS.ACCESS.NAMED_APPROVER_REQUIRED',
      message: 'Invite and name an institutional approver for this family.',
    });
  }
}
export interface DecisionInput {
  intentId: string;
  baseVersion: number;
  requestedBy: string;
  reason: string;
  evidenceRef: string;
  provenanceRef: string;
  effectiveFrom: Date;
  effectiveUntil: Date;
}
export function assertDecision(input: DecisionInput): void {
  if (
    !Number.isSafeInteger(input.baseVersion) ||
    input.baseVersion < 0 ||
    ![
      input.intentId,
      input.requestedBy,
      input.reason,
      input.evidenceRef,
      input.provenanceRef,
    ].every((value) => value.trim().length > 0) ||
    !Number.isFinite(input.effectiveFrom.getTime()) ||
    !Number.isFinite(input.effectiveUntil.getTime()) ||
    input.effectiveFrom >= input.effectiveUntil
  )
    unavailable('LMS.ACCESS.INVALID_DECISION');
}
export const decisionData = (
  actor: AccessActor,
  input: DecisionInput,
  operation: string,
) => ({
  ...accessScope(actor),
  intent_id: input.intentId,
  operation_id: operation,
  version_no: input.baseVersion + 1,
  actor_id: actor.userId,
  requested_by: input.requestedBy,
  reason: input.reason,
  evidence_ref: input.evidenceRef,
  provenance_ref: input.provenanceRef,
  effective_from: input.effectiveFrom,
  effective_until: input.effectiveUntil,
});
/** Stable object ordering makes retries independent of JSON property order. */
export function canonical(value: unknown): string {
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value))
    return `[${value.map((item) => canonical(item)).join(',')}]`;
  if (typeof value === 'object' && value !== null) {
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, item]) => `${JSON.stringify(name)}:${canonical(item)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}
export function assertReplay(stored: string, request: string): void {
  if (stored !== request) unavailable('LMS.ACCESS.INTENT_CONFLICT');
}
export function assertBase(actual: number, expected: number): void {
  if (actual !== expected) unavailable('LMS.ACCESS.BASE_VERSION_STALE');
}
