import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import { loadScopedAssessment } from './grade-target.helper';
import { toGradeVersionView } from './grade-version-view.helper';
import { versionScope } from './grade-version-store.helper';
import {
  loadPreparedLearners,
  loadReviewsByLearner,
  loadSignedPolicyStages,
  REVIEW_QUEUE_STATES,
} from './grade-review-queue.helper';
import { AcademicPublicationReviewQueueQueryDto } from './dto/academic-publication-review-queue.dto';

const DEFAULT_LIMIT = 25;

/**
 * Staff read of the grade versions routed to reviewers for one assessment
 * (FR-007, FR-008, FR-014; spec read scope "reviewers read the versions routed
 * to them"). Each row carries the server-derived `actor_is_preparer` so the
 * portal can explain separation of duties; the server still refuses on the
 * mutation. Drafts are never listed. No rank, position, ability, risk or
 * progression field. Keyset paginated (LIVE_KEYSET), at most 100 rows.
 */
@Injectable()
export class GradeReviewQueueService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: AcademicActor, query: AcademicPublicationReviewQueueQueryDto) {
    await loadScopedAssessment(this.prisma, actor, query.assessment_id);
    const limit = query.limit ?? DEFAULT_LIMIT;
    const policy = await loadSignedPolicyStages(this.prisma, actor);
    const projections = await this.prisma.grade_current_projections.findMany({
      where: {
        ...versionScope(actor),
        assessment_id: query.assessment_id,
        state: { in: [...REVIEW_QUEUE_STATES] },
        ...(query.cursor ? { learner_id: { gt: query.cursor } } : {}),
      },
      orderBy: { learner_id: 'asc' },
      take: limit + 1,
      select: { learner_id: true, current_version_id: true },
    });
    const page = projections.slice(0, limit);
    const learnerIds = page.map((p) => p.learner_id);
    const versions = await this.prisma.grade_versions.findMany({
      where: {
        ...versionScope(actor),
        assessment_id: query.assessment_id,
        id: { in: page.map((p) => p.current_version_id) },
      },
      take: limit,
    });
    const prepared = await loadPreparedLearners(
      this.prisma,
      actor,
      query.assessment_id,
      learnerIds,
    );
    const reviews = await loadReviewsByLearner(
      this.prisma,
      actor,
      query.assessment_id,
      learnerIds,
    );
    const byId = new Map(versions.map((v) => [v.id, v]));
    const items = page.flatMap((projection) => {
      const version = byId.get(projection.current_version_id);
      if (!version) return [];
      return [
        {
          learner_name: null as string | null,
          version: toGradeVersionView(version),
          actor_is_preparer: prepared.has(projection.learner_id),
          reviews: reviews.get(projection.learner_id) ?? [],
        },
      ];
    });
    return {
      policy,
      items,
      pagination: 'LIVE_KEYSET' as const,
      next_cursor:
        projections.length > limit ? page[page.length - 1].learner_id : null,
    };
  }
}
