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
} from './lms-assignment-anchor.helper';
import { assertNoMutablePolicyFields } from './lms-assignment-mutable-fields.guard';
import { resolveCreatorAssignmentVersion } from './lms-creator-assignment-version.helper';
import { mapAssignment, type LmsAssignmentView } from './lms-assignment.helper';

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
  const anchor = parseLmsAssignmentAnchor(dto);
  assertNoMutablePolicyFields(dto);
  const scope = await resolveLmsAssignmentAnchorScope(
    prisma,
    tenantId,
    anchor,
    roleRows,
    LMS_ASSIGNMENT_AUTHOR_ROLES,
  );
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
  const created = await prisma.lms_assignments.create({
    data: {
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
    },
    omit: LMS_ASSIGNMENT_PENDING_OMIT,
  });
  return mapAssignment(created);
}
