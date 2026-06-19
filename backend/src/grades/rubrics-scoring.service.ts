import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SaveRubricScoreDto } from './dto/save-rubric-score.dto';
import { assertSubmissionGradable } from '../assignments/assignment-grade-authz';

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

  /** 404 unless the submission exists in the caller's tenant. */
  private async assertSubmissionInTenant(
    submissionId: string,
    tenantId: string,
  ): Promise<void> {
    const submission = await this.prisma.assignment_submissions.findFirst({
      where: { id: submissionId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!submission) {
      throw new NotFoundException('Submission not found');
    }
  }

  /** List the rubric scores recorded for a submission, with criterion+level. */
  async listScores(submissionId: string, userId: string) {
    const tenantId = await this.resolveTenantId(userId);
    await this.assertSubmissionInTenant(submissionId, tenantId);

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
    await assertSubmissionGradable(this.prisma, {
      submissionId,
      tenantId,
      userId,
      roles,
    });

    const criteria = await this.prisma.rubric_criteria.findFirst({
      where: { id: dto.criteria_id, tenant_id: tenantId },
      select: { id: true, max_points: true },
    });
    if (!criteria) {
      throw new NotFoundException('Rubric criterion not found');
    }

    // Domain invariant: a criterion score cannot exceed the criterion ceiling
    // (rubric_criteria.max_points, Decimal(6,2)). The DTO only bounds @Min(0),
    // so without this an award of 50 on a max-10 criterion would inflate the
    // rubric total past its ceiling (mirror grades-crud assertScoreWithinBounds).
    const maxPoints = Number(criteria.max_points ?? 0);
    if (maxPoints > 0 && dto.points_awarded > maxPoints) {
      throw new BadRequestException(
        `Points awarded (${dto.points_awarded}) cannot exceed the criterion max points (${maxPoints})`,
      );
    }

    if (dto.level_id) {
      const level = await this.prisma.rubric_levels.findFirst({
        where: { id: dto.level_id, tenant_id: tenantId },
        select: { id: true, points: true },
      });
      if (!level) {
        throw new NotFoundException('Rubric level not found');
      }
      // When a level is selected its points define the criterion score; a
      // mismatched points_awarded would disagree with the level on the sheet.
      if (level.points != null && Number(level.points) !== dto.points_awarded) {
        throw new BadRequestException(
          `Points awarded (${dto.points_awarded}) must match the selected level's points (${Number(level.points)})`,
        );
      }
    }

    const existing = await this.prisma.submission_rubric_scores.findFirst({
      where: {
        submission_id: submissionId,
        criteria_id: dto.criteria_id,
        tenant_id: tenantId,
      },
      select: { id: true },
    });
    const data = {
      level_id: dto.level_id ?? null,
      points_awarded: dto.points_awarded,
      feedback: dto.feedback ?? null,
      graded_by: userId || null,
      graded_at: new Date(),
      updated_at: new Date(),
    };

    if (existing) {
      return this.prisma.submission_rubric_scores.update({
        where: { id: existing.id },
        data,
      });
    }

    return this.prisma.submission_rubric_scores.create({
      data: {
        tenant_id: tenantId,
        submission_id: submissionId,
        criteria_id: dto.criteria_id,
        ...data,
      },
    });
  }

  /** Sum points_awarded across a submission's rubric scores. */
  async calculate(
    submissionId: string,
    userId: string,
  ): Promise<{ totalScore: number }> {
    const tenantId = await this.resolveTenantId(userId);
    await this.assertSubmissionInTenant(submissionId, tenantId);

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
