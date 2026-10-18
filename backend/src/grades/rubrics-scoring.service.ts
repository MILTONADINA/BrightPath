import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SaveRubricScoreDto } from './dto/save-rubric-score.dto';
import {
  assertRubricSubmissionAccess,
  saveRubricScoreAtomic,
} from './rubrics-scoring-write.helper';

/**
 * RubricsScoringService — per-criterion scoring of an assignment submission.
 * Split out of RubricsService to respect the 200-line god-file limit. The
 * Prisma DB role bypasses RLS, so every read/write is tenant-scoped in code and
 * every client-supplied FK (submission_id/criteria_id/level_id) is validated to
 * belong to the caller tenant BEFORE the write.
 */
@Injectable()
export class RubricsScoringService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolve the caller's tenant from their user id (req.user.sub). */
  private async resolveTenantId(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }
    return profile.tenant_id;
  }

  /** List the rubric scores recorded for a submission, with criterion+level. */
  async listScores(submissionId: string, userId: string, roles?: string[]) {
    const tenantId = await this.resolveTenantId(userId);
    await assertRubricSubmissionAccess(this.prisma, {
      submissionId,
      tenantId,
      userId,
      roles,
    });

    const scores = await this.prisma.submission_rubric_scores.findMany({
      // prisma-scan-allow-unbounded: all of this submission's per-criterion scores are needed to render the grading sheet.
      where: { submission_id: submissionId, tenant_id: tenantId },
    });
    if (!scores.length) return [];

    // R72-16: batch the criteria + level lookups into ONE query each instead of
    // a per-score findFirst pair (was 2N sequential round trips on the pooler).
    const criteriaIds = [...new Set(scores.map((s) => s.criteria_id))];
    const levelIds = [
      ...new Set(
        scores.map((s) => s.level_id).filter((id): id is string => !!id),
      ),
    ];
    const [criteriaRows, levelRows] = await Promise.all([
      this.prisma.rubric_criteria.findMany({
        // prisma-scan-allow-unbounded: bounded by the submission's criteria ids.
        where: { id: { in: criteriaIds }, tenant_id: tenantId },
      }),
      levelIds.length
        ? this.prisma.rubric_levels.findMany({
            // prisma-scan-allow-unbounded: bounded by the submission's level ids.
            where: { id: { in: levelIds }, tenant_id: tenantId },
          })
        : [],
    ]);
    const criteriaById = new Map(criteriaRows.map((c) => [c.id, c]));
    const levelById = new Map(levelRows.map((l) => [l.id, l]));
    return scores.map((score) => ({
      ...score,
      criteria: criteriaById.get(score.criteria_id) ?? null,
      level: score.level_id ? (levelById.get(score.level_id) ?? null) : null,
    }));
  }

  /**
   * Upsert one criterion score for a submission. The caller must own/teach the
   * parent assignment; submission_id/criteria_id/level_id are tenant-validated
   * before the write; graded_by/graded_at are stamped server-side from the JWT.
   * No DB unique on (submission_id, criteria_id), so we match-then-update.
   */
  async saveScore(
    submissionId: string,
    dto: SaveRubricScoreDto,
    userId: string,
    roles?: string[],
  ) {
    const tenantId = await this.resolveTenantId(userId);
    return saveRubricScoreAtomic(this.prisma, {
      submissionId,
      tenantId,
      userId,
      roles,
      dto,
    });
  }

  /** Sum points_awarded across a submission's rubric scores. */
  async calculate(
    submissionId: string,
    userId: string,
    roles?: string[],
  ): Promise<{ totalScore: number }> {
    const tenantId = await this.resolveTenantId(userId);
    await assertRubricSubmissionAccess(this.prisma, {
      submissionId,
      tenantId,
      userId,
      roles,
    });

    const scores = await this.prisma.submission_rubric_scores.findMany({
      // prisma-scan-allow-unbounded: the total sums ALL of this submission's scores; a cap would silently undercount the grade.
      where: { submission_id: submissionId, tenant_id: tenantId },
      select: { points_awarded: true },
    });

    const totalScore = scores.reduce(
      (sum, score) => sum + Number(score.points_awarded ?? 0),
      0,
    );

    return { totalScore };
  }
}
