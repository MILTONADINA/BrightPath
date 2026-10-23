import { ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { deleteParentWithLockedGuard } from '../common/locked-parent-delete.helper';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';
import {
  assertAssignmentRefsInTenant,
  buildAssignmentUpdateData,
} from './assignment-tenant-guard';
import { assertCanGradeAssignment } from './assignment-grade-authz';
import {
  assertAssignmentHasNoSubmissions,
  deleteAssignmentWithoutSubmissions,
} from './assignment-delete-guard';
import { assertMaxScoreNotBelowGradedSubmissions } from './assignment-max-score-guard';
import { purgeAssignmentAttachments } from './assignment-attachments-purge.helper';
import {
  resolveAssignmentEffectiveRoles,
  resolveScopedAssignmentTarget,
  scopedAssignmentIdentityWhere,
} from './assignment-organization-scope.helper';
import {
  LMS_ASSIGNMENT_METADATA_SELECT,
  requireAssignmentMetadataSchema,
} from './assignment-pending-schema.helper';

export const ASSIGNMENT_MUTATE_ROLES = [
  'admin',
  'school_admin',
  'teacher',
  'class_teacher',
  'hod',
  'hod_tvet',
  'principal',
  'deputy_principal',
  'exam_officer',
  'owner',
  'org_admin',
  'platform_admin',
] as const;

export async function verifyAssignmentOwnership(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  userId: string,
  roles?: string[],
) {
  const target = await resolveScopedAssignmentTarget(
    prisma,
    tenantId,
    id,
    userId,
    roles ?? [],
    ASSIGNMENT_MUTATE_ROLES,
  );
  await assertCanGradeAssignment(prisma, {
    tenantId,
    assignment: target,
    userId,
    roles: target.effectiveRoles,
  });
  const assignment = await requireAssignmentMetadataSchema(() =>
    prisma.lms_assignments.findFirst({
      where: scopedAssignmentIdentityWhere(target, tenantId),
      select: LMS_ASSIGNMENT_METADATA_SELECT,
    }),
  );
  if (!assignment) throw new NotFoundException('Assignment not found');
  return assignment;
}

export async function updateScopedAssignment(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  dto: UpdateAssignmentDto,
  userId: string,
  roles?: string[],
) {
  const existing = await verifyAssignmentOwnership(
    prisma,
    id,
    tenantId,
    userId,
    roles,
  );
  await assertAssignmentRefsInTenant(prisma, tenantId, {
    course_id: dto.course_id,
    class_id: dto.class_section_id,
    subject_id: dto.subject_id,
    term_id: dto.term_id,
  });
  // Any change of the (class, subject) destination is re-authorized: a subject-only
  // PATCH must not let a HOD/teacher move work into a subject they do not head or teach.
  if (dto.class_section_id !== undefined || dto.subject_id !== undefined) {
    const destinationClassId =
      dto.class_section_id !== undefined
        ? (dto.class_section_id ?? null)
        : existing.class_id;
    const targetRoles = await resolveAssignmentEffectiveRoles(
      prisma,
      tenantId,
      destinationClassId,
      userId,
      roles ?? [],
      ASSIGNMENT_MUTATE_ROLES,
    );
    if (!targetRoles.length) {
      throw new ForbiddenException(
        'No role row authorizes the destination assignment school',
      );
    }
    await assertCanGradeAssignment(prisma, {
      tenantId,
      assignment: {
        created_by: existing.created_by,
        class_id: destinationClassId,
        subject_id:
          dto.subject_id !== undefined
            ? (dto.subject_id ?? null)
            : existing.subject_id,
      },
      userId,
      roles: targetRoles,
    });
  }
  await assertMaxScoreNotBelowGradedSubmissions(
    prisma,
    id,
    tenantId,
    existing.max_score == null ? null : Number(existing.max_score),
    dto.total_points,
  );
  return requireAssignmentMetadataSchema(() =>
    prisma.lms_assignments.update({
      where: { id, tenant_id: tenantId, class_id: existing.class_id },
      data: buildAssignmentUpdateData(dto),
      select: LMS_ASSIGNMENT_METADATA_SELECT,
    }),
  );
}

export async function removeScopedAssignment(
  prisma: PrismaService,
  supabase: SupabaseService,
  logger: Logger,
  id: string,
  tenantId: string,
  userId: string,
  roles?: string[],
) {
  const existing = await verifyAssignmentOwnership(
    prisma,
    id,
    tenantId,
    userId,
    roles,
  );
  return deleteParentWithLockedGuard(
    prisma,
    'lms_assignments',
    id,
    tenantId,
    () => new NotFoundException('Assignment not found'),
    async (tx) => {
      const stillAuthorized = await tx.lms_assignments.findFirst({
        where: { id, tenant_id: tenantId, class_id: existing.class_id },
        select: { id: true },
      });
      if (!stillAuthorized) {
        throw new ForbiddenException(
          'Assignment school changed while authorization was in progress',
        );
      }
      await assertAssignmentHasNoSubmissions(tx, id, tenantId);
      await purgeAssignmentAttachments({
        prisma: tx,
        client: supabase.getClient(),
        logger,
        assignmentId: id,
        tenantId,
      });
      return deleteAssignmentWithoutSubmissions(tx, id, tenantId);
    },
    30_000,
  );
}
