import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LMS_ASSIGNMENT_PENDING_OMIT } from '../assignments/assignment-pending-schema.helper';
import { assertCallerCanMutateAssessment } from '../assessments/assessment-ownership';
import { resolveTenantInstant } from '../common/tenant-timezone.util';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { CreateLmsAssignmentDto } from './dto/create-lms-assignment.dto';
import { LMS_ASSIGNMENT_AUTHOR_ROLES } from './lms-access-roles';
import {
  parseLmsAssignmentAnchor,
  resolveLmsAssignmentAnchorScope,
  type LmsAssignmentAnchor,
} from './lms-assignment-anchor.helper';
import { emitLmsSignal } from './lms-assignment-model-access.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertNoMutablePolicyFields } from './lms-assignment-mutable-fields.guard';
import { resolveCreatorAssignmentVersion } from './lms-creator-assignment-version.helper';
import { mapAssignment, type LmsAssignmentView } from './lms-assignment.helper';
import { scalarText } from '../common/scalar-text.helper';

/**
 * US-65.1: create a draft assignment on exactly one delivery anchor. The anchor shape is
 * refused before any row is read; tenant and school are re-derived from the anchor rows;
 * the creator's staff-assignment version is stored. No row exists on any refusal.
 */
export async function createLmsAssignmentDraft(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  dto: CreateLmsAssignmentDto,
  roleRows: readonly ActorRoleRow[],
): Promise<LmsAssignmentView> {
  const data = await beforeWrite(() =>
    draftRow(prisma, tenantId, userId, dto, roleRows),
  );
  const created = await prisma.lms_assignments.create({
    data,
    omit: LMS_ASSIGNMENT_PENDING_OMIT,
  });
  return mapAssignment(created);
}

/** Every check and read of a new draft; it writes nothing. */
async function draftRow(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  dto: CreateLmsAssignmentDto,
  roleRows: readonly ActorRoleRow[],
): Promise<Prisma.lms_assignmentsUncheckedCreateInput> {
  const denied = (error: unknown): never => logAnchorDenial(tenantId, error);
  let anchor: LmsAssignmentAnchor;
  try {
    anchor = parseLmsAssignmentAnchor(dto);
  } catch (error) {
    return denied(error);
  }
  assertNoMutablePolicyFields(dto);
  const scope = await resolveLmsAssignmentAnchorScope(
    prisma,
    tenantId,
    anchor,
    roleRows,
    LMS_ASSIGNMENT_AUTHOR_ROLES,
  ).catch(denied);
  await assertCallerCanMutateAssessment(
    prisma,
    {
      class_section_id:
        anchor.kind === 'class_subject' ? anchor.class_id : null,
      subject_id: anchor.kind === 'class_subject' ? anchor.subject_id : null,
    },
    tenantId,
    { userId, roles: scope.effectiveRoles },
  );
  const creatorVersion = await resolveCreatorAssignmentVersion(
    prisma,
    tenantId,
    userId,
    anchor,
    scope.effectiveRoles,
  );
  return {
    tenant_id: tenantId,
    organization_id: scope.organizationId,
    anchor_kind: anchor.kind,
    creator_assignment_version: creatorVersion,
    lifecycle_state: 'draft',
    created_by: userId,
    course_id: null,
    course_offering_id:
      anchor.kind === 'course_offering' ? anchor.course_offering_id : null,
    class_id: anchor.kind === 'class_subject' ? anchor.class_id : null,
    subject_id: anchor.kind === 'class_subject' ? anchor.subject_id : null,
    title: dto.title,
    description: dto.description,
    instructions: dto.instructions ?? null,
    submission_format: dto.submission_format ?? null,
    max_score:
      dto.max_score == null ? undefined : new Prisma.Decimal(dto.max_score),
    due_date: dto.due_date
      ? await resolveTenantInstant(prisma, tenantId, dto.due_date)
      : null,
  };
}

/**
 * US-65.1: a typed anchor refusal is logged with opaque identifiers and the refusal reason
 * only; no title, description or other request payload is logged.
 */
function logAnchorDenial(tenantId: string, error: unknown): never {
  if (
    error instanceof DomainException &&
    error.code === ErrorCode.ASSIGNMENT_ANCHOR_INVALID
  ) {
    emitLmsSignal('assignment_anchor_invalid', {
      tenant_id: tenantId,
      reason: scalarText(error.details?.reason, 'unknown'),
    });
  }
  throw error;
}
