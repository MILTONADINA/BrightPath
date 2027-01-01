import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LMS_ASSIGNMENT_PENDING_OMIT } from '../assignments/assignment-pending-schema.helper';
import { assertAssignmentMutator } from '../assignments/assignment-tenant-guard';
import { assertCallerCanMutateAssessment } from '../assessments/assessment-ownership';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveTenantInstant } from '../common/tenant-timezone.util';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { UpdateLmsAssignmentDto } from './dto/update-lms-assignment.dto';
import { LMS_ASSIGNMENT_AUTHOR_ROLES } from './lms-access-roles';
import {
  parseLmsAssignmentAnchor,
  resolveLmsAssignmentAnchorScope,
} from './lms-assignment-anchor.helper';
import { assertNoMutablePolicyFields } from './lms-assignment-mutable-fields.guard';
import { mergeLmsAssignmentRefs } from './lms-assignment-write-data.helper';
import { resolveCreatorAssignmentVersion } from './lms-creator-assignment-version.helper';
import { mapAssignment, type LmsAssignmentView } from './lms-assignment.helper';

export interface LmsAssignmentModelRow {
  id: string;
  created_by: string;
  course_id: string | null;
  course_offering_id: string | null;
  subject_id: string | null;
  class_id: string | null;
  anchor_kind: string;
  lifecycle_state: string;
  assignment_version: number;
}

/** A row on the enabled path: anything other than a legacy (pre-model) assignment. */
export function isModelAssignment(row: {
  anchor_kind?: string | null;
}): boolean {
  return row.anchor_kind != null && row.anchor_kind !== 'legacy';
}

/**
 * US-65.2: a draft is edited in place under a compare-and-set on its version; a
 * published assignment is refused with ASSIGNMENT_PUBLISHED_IMMUTABLE (its terms change
 * only through a reasoned superseding extension).
 */
export async function updateLmsAssignmentDraft(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  existing: LmsAssignmentModelRow,
  dto: UpdateLmsAssignmentDto,
  roleRows: readonly ActorRoleRow[],
): Promise<LmsAssignmentView> {
  const data = await beforeWrite(() =>
    draftChange(prisma, tenantId, userId, existing, dto, roleRows),
  );
  const changed = await prisma.lms_assignments.updateMany({
    where: {
      id: existing.id,
      tenant_id: tenantId,
      created_by: existing.created_by,
      lifecycle_state: 'draft',
      assignment_version: existing.assignment_version,
    },
    data,
  });
  // Nothing was written: the compare-and-set matched no row.
  if (changed.count !== 1)
    throw Object.assign(versionConflict(existing.assignment_version), {
      provenNoEffect: true,
    });
  const updated = await prisma.lms_assignments.findFirst({
    where: { id: existing.id, tenant_id: tenantId },
    omit: LMS_ASSIGNMENT_PENDING_OMIT,
  });
  if (!updated) throw versionConflict(existing.assignment_version);
  return mapAssignment(updated);
}

/** Every check and read of a draft edit; it writes nothing. */
async function draftChange(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  existing: LmsAssignmentModelRow,
  dto: UpdateLmsAssignmentDto,
  roleRows: readonly ActorRoleRow[],
): Promise<Prisma.lms_assignmentsUncheckedUpdateManyInput> {
  const merged = mergeLmsAssignmentRefs(existing, dto);
  const anchor = parseLmsAssignmentAnchor(merged);
  const scope = await resolveLmsAssignmentAnchorScope(
    prisma,
    tenantId,
    anchor,
    roleRows,
    LMS_ASSIGNMENT_AUTHOR_ROLES,
  );
  assertAssignmentMutator(existing.created_by, userId, scope.effectiveRoles);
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
  if (existing.lifecycle_state === 'published') {
    throw new DomainException(
      ErrorCode.ASSIGNMENT_PUBLISHED_IMMUTABLE,
      'A published assignment cannot be edited. Record an extension with a reason instead.',
      { current_version: existing.assignment_version },
    );
  }
  assertNoMutablePolicyFields(dto);
  if (
    dto.base_version !== undefined &&
    dto.base_version !== existing.assignment_version
  ) {
    throw versionConflict(existing.assignment_version);
  }
  const data: Prisma.lms_assignmentsUncheckedUpdateManyInput = {
    updated_at: new Date(),
    assignment_version: { increment: 1 },
    anchor_kind: anchor.kind,
    organization_id: scope.organizationId,
    course_id: null,
    course_offering_id:
      anchor.kind === 'course_offering' ? anchor.course_offering_id : null,
    class_id: anchor.kind === 'class_subject' ? anchor.class_id : null,
    subject_id: anchor.kind === 'class_subject' ? anchor.subject_id : null,
    creator_assignment_version: await resolveCreatorAssignmentVersion(
      prisma,
      tenantId,
      userId,
      anchor,
      scope.effectiveRoles,
    ),
  };
  if (dto.title !== undefined) data.title = dto.title;
  if (dto.description !== undefined) data.description = dto.description;
  if (dto.instructions !== undefined) data.instructions = dto.instructions;
  if (dto.submission_format !== undefined)
    data.submission_format = dto.submission_format;
  if (dto.max_score !== undefined)
    data.max_score = new Prisma.Decimal(dto.max_score);
  if (dto.due_date !== undefined)
    data.due_date = dto.due_date
      ? await resolveTenantInstant(prisma, tenantId, dto.due_date)
      : null;
  return data;
}

function versionConflict(currentVersion: number): DomainException {
  return new DomainException(
    ErrorCode.ASSIGNMENT_VERSION_CONFLICT,
    'The assignment changed while you were editing it. Reload and try again.',
    { current_version: currentVersion },
  );
}
