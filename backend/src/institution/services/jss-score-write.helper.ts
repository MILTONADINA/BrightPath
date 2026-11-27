import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { RecordPracticalScoreDto } from '../dto/institution.dto';
import { assertCanMutateJssScore } from './jss-tenant-guard';

/** Applied columns only; created_at is still pending in production DDL. */
export const JSS_PRACTICAL_SCORE_LIVE_SELECT = {
  id: true,
  tenant_id: true,
  assessment_id: true,
  student_id: true,
  score: true,
  skill_breakdown: true,
  teacher_comments: true,
  graded_by: true,
  graded_at: true,
  updated_at: true,
} as const;

export const JSS_PRACTICAL_SCORE_DETAIL_SELECT = {
  ...JSS_PRACTICAL_SCORE_LIVE_SELECT,
  jss_practical_assessments: true,
  students: { select: { id: true, first_name: true, last_name: true } },
  // PII clamp (STUDENT/PARENT callers): grader = id + full_name only.
  profiles: { select: { id: true, full_name: true } },
} as const;

/**
 * Serialize the unique (assessment, student) score state machine. The lock is
 * held until the upsert commits, so a competing first writer must observe and
 * honor the winner's grader ownership before it can update the row.
 */
export async function writeJssScoreSerialized(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  data: RecordPracticalScoreDto,
  roles?: string[],
) {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const lockKey = `${tenantId}:${data.assessment_id}:${data.student_id}`;
    await tx.$executeRaw`
      SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))
    `;

    const current = await tx.jss_practical_scores.findFirst({
      where: {
        tenant_id: tenantId,
        assessment_id: data.assessment_id,
        student_id: data.student_id,
      },
      select: { graded_by: true },
    });
    assertCanMutateJssScore(current?.graded_by ?? null, userId, roles);

    const scoreData = {
      score: data.score,
      teacher_comments: data.feedback ?? null,
      graded_by: userId,
      graded_at: new Date(),
    };
    return tx.jss_practical_scores.upsert({
      where: {
        assessment_id_student_id: {
          assessment_id: data.assessment_id,
          student_id: data.student_id,
        },
      },
      update: scoreData,
      create: {
        ...scoreData,
        tenant_id: tenantId,
        assessment_id: data.assessment_id,
        student_id: data.student_id,
      },
      select: JSS_PRACTICAL_SCORE_LIVE_SELECT,
    });
  });
}
