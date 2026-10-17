import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SaveRubricScoreDto } from './dto/save-rubric-score.dto';
import { assertSubmissionGradable } from '../assignments/assignment-grade-authz';
import { assertHodOwnsSubject } from './hod-department-guard';

const HOD_ROLES = ['hod', 'hod_tvet'];

function hasHodRole(roles?: string[]): boolean {
  return (roles ?? []).some((role) => HOD_ROLES.includes(role));
}

export async function assertRubricSubmissionAccess(
  prisma: PrismaService,
  params: {
    submissionId: string;
    tenantId: string;
    userId: string;
    roles?: string[];
  },
): Promise<void> {
  const nonHodRoles = (params.roles ?? []).filter(
    (role) => !HOD_ROLES.includes(role),
  );
  try {
    // First preserve assignment ownership/teaching capability. This matters for
    // teacher+HOD users assigned outside the department they head.
    await assertSubmissionGradable(prisma, {
      ...params,
      roles: nonHodRoles,
    });
    return;
  } catch (error) {
    if (!(error instanceof ForbiddenException) || !hasHodRole(params.roles)) {
      throw error;
    }
  }

  // HOD-only fallback: establish tenant ownership, then bind the submission's
  // parent assignment subject to the caller's active department headship.
  await assertSubmissionGradable(prisma, params);
  const submission = await prisma.assignment_submissions.findFirst({
    where: { id: params.submissionId, tenant_id: params.tenantId },
    select: {
      lms_assignments: { select: { subject_id: true } },
    },
  });
  if (!submission?.lms_assignments) {
    throw new NotFoundException('Submission not found');
  }
  await assertHodOwnsSubject(prisma, {
    userId: params.userId,
    tenantId: params.tenantId,
    subjectId: submission.lms_assignments.subject_id,
    roles: params.roles,
  });
}

export async function saveRubricScoreAtomic(
  prisma: PrismaService,
  params: {
    submissionId: string;
    tenantId: string;
    userId: string;
    roles?: string[];
    dto: SaveRubricScoreDto;
  },
) {
  await assertRubricSubmissionAccess(prisma, params);
  const { dto, tenantId, submissionId, userId } = params;
  const criteria = await prisma.rubric_criteria.findFirst({
    where: { id: dto.criteria_id, tenant_id: tenantId },
    select: { id: true, max_points: true },
  });
  if (!criteria) throw new NotFoundException('Rubric criterion not found');

  const maxPoints = Number(criteria.max_points);
  if (dto.points_awarded > maxPoints) {
    throw new BadRequestException(
      `Points awarded (${dto.points_awarded}) cannot exceed the criterion max points (${maxPoints})`,
    );
  }

  if (dto.level_id) {
    const level = await prisma.rubric_levels.findFirst({
      where: {
        id: dto.level_id,
        criteria_id: dto.criteria_id,
        tenant_id: tenantId,
      },
      select: { id: true, points: true },
    });
    if (!level) throw new NotFoundException('Rubric level not found');
    if (Number(level.points) !== dto.points_awarded) {
      throw new BadRequestException(
        `Points awarded (${dto.points_awarded}) must match the selected level's points (${Number(level.points)})`,
      );
    }
  }

  const [saved] = await prisma.$queryRaw<Record<string, unknown>[]>(Prisma.sql`
    INSERT INTO public.submission_rubric_scores
      (tenant_id, submission_id, criteria_id, level_id, points_awarded,
       feedback, graded_by, graded_at, updated_at)
    VALUES
      (${tenantId}::uuid, ${submissionId}::uuid, ${dto.criteria_id}::uuid,
       ${dto.level_id ?? null}::uuid, ${dto.points_awarded},
       ${dto.feedback ?? null}, ${userId || null}::uuid, NOW(), NOW())
    ON CONFLICT (submission_id, criteria_id)
    DO UPDATE SET
      level_id = EXCLUDED.level_id,
      points_awarded = EXCLUDED.points_awarded,
      feedback = EXCLUDED.feedback,
      graded_by = EXCLUDED.graded_by,
      graded_at = EXCLUDED.graded_at,
      updated_at = EXCLUDED.updated_at
    RETURNING *
  `);
  if (!saved) {
    throw new InternalServerErrorException('Rubric score was not saved');
  }
  return saved;
}
