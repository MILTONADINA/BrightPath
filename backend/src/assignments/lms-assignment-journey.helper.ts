import { createHash } from 'crypto';
import { ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { normalizeRole } from '../auth/app-roles';
import {
  resolveActorRoleRows,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  type LmsJourneyCapability,
  journeyCapabilitiesForRoles,
} from '../common/capabilities/lms-assignment-journey.capabilities';
import { liveAssignmentOnly } from '../teacher/teaching-assignee.helper';

/**
 * Feature 64 shared scope and idempotency helpers (FR-004, FR-008, FR-013, FR-014).
 *
 * Prisma runs as service_role and bypasses RLS, so every read and write below predicates
 * tenant, school leaf (`organization_id`, derived from the assignment's class, never from the
 * client) and the resource explicitly. A caller outside the resource scope receives the same
 * 404 as a missing record so existence is never confirmed.
 */

export const JOURNEY_PAGE_DEFAULT = 25;
export const JOURNEY_PAGE_MAX = 100;
export const JOURNEY_AUDIENCE_MAX = 2000;

export interface JourneyAssignmentScope {
  tenantId: string;
  organizationId: string;
  assignmentId: string;
  classId: string;
  subjectId: string | null;
  title: string;
  description: string;
  instructions: string | null;
  maxScore: Prisma.Decimal | null;
  dueAt: Date | null;
}

export function journeyNotFound(): DomainException {
  return new DomainException(ErrorCode.LMS_ASSIGNMENT_NOT_FOUND, 'Not found');
}

function canonical(value: unknown): string {
  if (value === undefined) return 'null';
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical(record[k])}`).join(',')}}`;
}

/** Semantic digest bound to operation, actor, scope and request (SECURITY_SPEC 1.5). */
export function journeyDigest(value: unknown): string {
  return createHash('sha256').update(canonical(value)).digest('hex');
}

/** A replayed intent must carry the same semantic request, else 409. */
export function assertSameIntent(storedDigest: string, digest: string): void {
  if (storedDigest !== digest) {
    throw new DomainException(
      ErrorCode.LMS_ASSIGNMENT_INTENT_REUSED,
      'This intent was already used for a different request.',
    );
  }
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/** Lost-response class: the commit outcome cannot be known from this process. */
export function isIndeterminateFailure(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientUnknownRequestError) return true;
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    ['P1001', 'P1002', 'P1008', 'P1017', 'P2024'].includes(error.code)
  );
}

export function journeyPageSize(limit?: number): number {
  if (!limit || !Number.isFinite(limit)) return JOURNEY_PAGE_DEFAULT;
  return Math.min(Math.max(Math.trunc(limit), 1), JOURNEY_PAGE_MAX);
}

/** Header value of the durable idempotency contract, or a key derived from the intent. */
export function journeyIdempotencyKey(
  header: string | undefined,
  intentId: string,
): string {
  const value = (header ?? '').trim();
  return value.length >= 8 && value.length <= 128
    ? value
    : `intent:${intentId}`;
}

/** Assignment plus its school leaf, inside the tenant. Classless assignments are not in scope. */
export async function resolveJourneyAssignment(
  prisma: PrismaService,
  tenantId: string,
  assignmentId: string,
): Promise<JourneyAssignmentScope> {
  const row = await prisma.lms_assignments.findFirst({
    where: { id: assignmentId, tenant_id: tenantId, class_id: { not: null } },
    select: {
      id: true,
      class_id: true,
      subject_id: true,
      title: true,
      description: true,
      instructions: true,
      max_score: true,
      due_date: true,
      classes: { select: { tenant_id: true, organization_id: true } },
    },
  });
  if (
    !row ||
    !row.class_id ||
    !row.classes ||
    row.classes.tenant_id !== tenantId
  ) {
    throw journeyNotFound();
  }
  return {
    tenantId,
    organizationId: row.classes.organization_id,
    assignmentId: row.id,
    classId: row.class_id,
    subjectId: row.subject_id,
    title: row.title,
    description: row.description,
    instructions: row.instructions,
    maxScore: row.max_score,
    dueAt: row.due_date,
  };
}

function startOfUtcDay(now: Date): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
}

/** Current (not ended) teaching assignment of the caller on the assignment's class/subject. */
export async function hasCurrentStaffAssignment(
  prisma: PrismaService,
  scope: JourneyAssignmentScope,
  userId: string,
  now: Date = new Date(),
): Promise<boolean> {
  const row = await prisma.class_subjects.findFirst({
    where: {
      tenant_id: scope.tenantId,
      teacher_id: userId,
      ...(await liveAssignmentOnly(prisma, scope.tenantId, userId)),
      ...(scope.subjectId ? { subject_id: scope.subjectId } : {}),
      OR: [
        { effective_to: null },
        { effective_to: { gte: startOfUtcDay(now) } },
      ],
      class_sections: {
        is: {
          tenant_id: scope.tenantId,
          class_id: scope.classId,
          classes: {
            is: {
              tenant_id: scope.tenantId,
              organization_id: scope.organizationId,
            },
          },
        },
      },
    },
    select: { id: true },
  });
  return row !== null;
}

/**
 * FR-008: exact capability AND current staff assignment. Without a current assignment the
 * caller learns nothing (404); with one but without the capability the answer is 403.
 */
export async function assertJourneyStaffAuthority(
  prisma: PrismaService,
  scope: JourneyAssignmentScope,
  userId: string,
  capability: LmsJourneyCapability,
): Promise<void> {
  if (!(await hasCurrentStaffAssignment(prisma, scope, userId)))
    throw journeyNotFound();
  const rows = await resolveActorRoleRows(prisma, scope.tenantId, userId);
  const roles = rolesEffectiveInOrganization(rows, scope.organizationId)
    .map((role) => normalizeRole(role))
    .filter((role): role is NonNullable<typeof role> => role !== null);
  if (!journeyCapabilitiesForRoles(roles).has(capability)) {
    throw new DomainException(
      ErrorCode.LMS_ASSIGNMENT_CAPABILITY_REQUIRED,
      'The required capability is not granted.',
    );
  }
}

/** Enrolment predicate on the assignment's class inside tenant and leaf. */
export function enrolledInClassWhere(
  scope: Pick<
    JourneyAssignmentScope,
    'tenantId' | 'organizationId' | 'classId'
  >,
): Prisma.studentsWhereInput {
  return {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    deleted_at: null,
    student_enrollments: {
      some: {
        tenant_id: scope.tenantId,
        deleted_at: null,
        status: { in: ENROLLED_STATUSES },
        class_sections: {
          is: { tenant_id: scope.tenantId, class_id: scope.classId },
        },
      },
    },
  };
}

/** FR-013: the learner is the verified principal; a non-enrolled caller gets 404. */
export async function resolveJourneyLearner(
  prisma: PrismaService,
  scope: JourneyAssignmentScope,
  userId: string,
): Promise<{ studentId: string }> {
  const student = await prisma.students.findFirst({
    where: { ...enrolledInClassWhere(scope), profile_id: userId },
    select: { id: true },
  });
  if (!student) throw journeyNotFound();
  return { studentId: student.id };
}

/** Bounded roster read; exceeding the bound fails closed instead of truncating. */
export function requireBoundedAudience<T>(rows: T[]): T[] {
  if (rows.length > JOURNEY_AUDIENCE_MAX) {
    throw new ServiceUnavailableException(
      'Audience exceeds the safe publication bound',
    );
  }
  return rows;
}
