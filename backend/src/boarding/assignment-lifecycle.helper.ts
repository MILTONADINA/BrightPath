import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

export interface AssignmentContext {
  tenantId: string;
  schoolId: string;
  actorId: string;
  scope: ActorOrganizationScope;
  /** The provider session, whose second factor a decision reads. */
  sessionId?: string | null;
}

export interface AssignmentDecisionInput {
  intent_id: string;
  reason: string;
  evidence_ref: string;
  evidence_provenance: string;
  effective_from: Date;
  effective_to: Date | null;
  prior_id: string | null;
  action: 'ISSUE' | 'CORRECT' | 'REVOKE';
}

export function assignmentConflict(): never {
  throw new ConflictException({ code: 'ASSIGNMENT_VERSION_CONFLICT' });
}

/** P2028: the wait for the school lock outlived the transaction; nothing was
 * written, so the caller reads and tries again.
 */
export function assignmentLockWait(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2028'
  )
    assignmentConflict();
  throw error;
}

/** A3: evidence references record provenance, never an inferred clear result. */
export function validateAssignmentDecision(
  input: AssignmentDecisionInput,
): void {
  const strings = [
    input.intent_id,
    input.reason,
    input.evidence_ref,
    input.evidence_provenance,
  ];
  if (
    strings.some((v) => typeof v !== 'string' || !v.trim() || v.length > 500) ||
    !Number.isFinite(input.effective_from?.getTime()) ||
    (input.effective_to !== null &&
      (!Number.isFinite(input.effective_to?.getTime()) ||
        input.effective_to <= input.effective_from)) ||
    !['ISSUE', 'CORRECT', 'REVOKE'].includes(input.action) ||
    (input.action === 'ISSUE' ? input.prior_id !== null : !input.prior_id) ||
    (input.action === 'REVOKE' && input.effective_to !== null)
  ) {
    throw new BadRequestException({ code: 'ASSIGNMENT_DECISION_INVALID' });
  }
}

/** Canonical semantic request; actor and scope are part of durable replay. */
export function assignmentRequest(
  context: AssignmentContext,
  input: AssignmentDecisionInput,
  subject: Record<string, string>,
) {
  return {
    tenant_id: context.tenantId,
    organization_id: context.schoolId,
    actor_id: context.actorId,
    ...subject,
    action: input.action,
    prior_id: input.prior_id,
    effective_from: input.effective_from.toISOString(),
    effective_to: input.effective_to?.toISOString() ?? null,
    reason: input.reason,
    evidence_ref: input.evidence_ref,
    evidence_provenance: input.evidence_provenance,
  };
}

/** Field by field. An id has one value and several spellings, and the database
 * returns it in lower case (feature-30 FR-034). */
export function sameAssignmentRequest(
  stored: unknown,
  request: ReturnType<typeof assignmentRequest>,
): boolean {
  if (!stored || typeof stored !== 'object' || Array.isArray(stored))
    return false;
  const spelled = (field: string, value: unknown) =>
    field.endsWith('_id') && typeof value === 'string'
      ? value.toLowerCase()
      : value;
  return (
    Object.keys(stored).length === Object.keys(request).length &&
    Object.entries(request).every(
      ([field, value]) =>
        spelled(field, Reflect.get(stored, field)) === spelled(field, value),
    )
  );
}

/**
 * Which prior assignment a decision may end. A revocation may bring forward an
 * ending that has not taken effect: endings are append-only and the earliest
 * one is the end. A correction may not, because the row that replaces the prior
 * one would outlive the ending already recorded.
 */
export function endablePriorEndings(input: AssignmentDecisionInput) {
  return input.action === 'REVOKE'
    ? { none: { effective_at: { lte: input.effective_from } } }
    : { none: {} };
}

/**
 * Who a boarding decision is about, or null when there is nobody to assign.
 * Ending never depends on the assignee still being staff: the row being ended
 * names them. Creating or replacing needs a live staff member of this school.
 */
export function boardingAssignee(
  tx: Pick<Prisma.TransactionClient, 'staff'>,
  school: { tenant_id: string; organization_id: string },
  input: AssignmentDecisionInput & { staff_user_id: string },
): Promise<{ user_id: string } | null> {
  if (input.action === 'REVOKE')
    return Promise.resolve({ user_id: input.staff_user_id });
  return tx.staff.findFirst({
    where: { ...school, user_id: input.staff_user_id, deleted_at: null },
    select: { user_id: true },
  });
}

/**
 * The staff filter of a decision: ending reads the assignee's row in any state
 * (offboarding keeps it, tombstoned), creating or replacing only a live one.
 */
export function liveStaffOnly(input: AssignmentDecisionInput) {
  return input.action === 'REVOKE' ? {} : { deleted_at: null };
}

/**
 * A decision may not be dated before the row it ends starts, with one case: a
 * row that has not started yet (server clock) can be revoked today, which
 * cancels it.
 */
export function datedBeforeStart(
  input: AssignmentDecisionInput,
  start: Date,
): boolean {
  if (input.effective_from >= start) return false;
  return !(input.action === 'REVOKE' && start > new Date());
}

/** Shared half-open validity predicate; legacy rows retain their old revocation. */
export function liveBoardingAssignmentWhere(at = new Date()) {
  return {
    revoked_at: null,
    granted_at: { lte: at },
    OR: [{ effective_to: null }, { effective_to: { gt: at } }],
    endings: { none: { effective_at: { lte: at } } },
  };
}
