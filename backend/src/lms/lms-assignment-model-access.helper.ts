import { Logger, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LMS_ASSIGNMENT_PENDING_OMIT } from '../assignments/assignment-pending-schema.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  rolesEffectiveInOrganization,
  type ActorRoleRow,
} from '../common/organization-scope.helper';

const logger = new Logger('LmsAssignmentModel');

export type LmsModelAssignmentRow = Prisma.lms_assignmentsGetPayload<{
  omit: { assignment_type: true; term_id: true };
}>;

/**
 * Load an enabled-path assignment for a staff caller. A missing row, another tenant, a
 * legacy row or a school the caller holds no authorizing role row in all answer 404, so
 * existence is never confirmed. Tenant is always in the predicate (service_role bypasses
 * RLS).
 */
export async function loadAssignmentForStaff(
  prisma: PrismaService,
  tenantId: string,
  assignmentId: string,
  roleRows: readonly ActorRoleRow[],
): Promise<LmsModelAssignmentRow> {
  const row = await prisma.lms_assignments.findFirst({
    where: { id: assignmentId, tenant_id: tenantId },
    omit: LMS_ASSIGNMENT_PENDING_OMIT,
  });
  if (
    !row ||
    row.anchor_kind === 'legacy' ||
    rolesEffectiveInOrganization(roleRows, row.organization_id ?? null)
      .length === 0
  ) {
    throw new NotFoundException('Assignment not found');
  }
  return row;
}

/** The caller's tenant, derived from the principal, never from the request. */
export async function requireTenantId(
  prisma: PrismaService,
  userId: string,
): Promise<string> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) {
    throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');
  }
  return profile.tenant_id;
}

/** Opaque-id signal; carries no learner content (SC-006). */
export function emitLmsSignal(
  signal:
    | 'assignment_anchor_invalid'
    | 'submission_payload_invalid'
    | 'assignment_version_conflict'
    | 'attempt_duplicate_suppressed',
  fields: Record<string, string | number>,
): void {
  logger.warn(JSON.stringify({ signal, ...fields }));
}

export function versionConflict(
  tenantId: string,
  assignmentId: string,
  currentVersion: number,
): DomainException {
  emitLmsSignal('assignment_version_conflict', {
    tenant_id: tenantId,
    assignment_id: assignmentId,
  });
  return new DomainException(
    ErrorCode.ASSIGNMENT_VERSION_CONFLICT,
    'The assignment changed while you were working. Reload and try again.',
    { current_version: currentVersion },
  );
}

export function intentReused(): DomainException {
  return new DomainException(
    ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    'This request id was already used for a different request.',
  );
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/** Run a unit of work, mapping a lost intent race to a re-read by the caller. */
export async function raceToNull<T>(run: () => Promise<T>): Promise<T | null> {
  try {
    return await run();
  } catch (error) {
    if (isUniqueViolation(error)) return null;
    throw error;
  }
}
