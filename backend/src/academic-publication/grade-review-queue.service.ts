import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  decodeListCursorId,
  encodeListCursor,
  type ListCursorBinding,
} from '../common/bound-list-cursor.helper';
import type { AcademicActor } from './academic-publication-actor.helper';
import { loadScopedAssessment } from './grade-target.helper';
import { toGradeVersionView } from './grade-version-view.helper';
import { loadReviewQueueVersions } from './grade-review-queue-read-helper';
import {
  loadPreparedLearners,
  loadReviewsByLearner,
  loadSignedPolicyStages,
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

  async list(
    actor: AcademicActor,
    query: AcademicPublicationReviewQueueQueryDto,
  ) {
    const binding: ListCursorBinding & { keyKind: 'id' } = {
      endpoint: 'GET /academic-publication/grades/review-queue',
      keyKind: 'id',
      tenantId: actor.tenantId,
      schoolIds: [actor.organizationId],
      filter: {
        assessmentId: query.assessment_id,
        actorId: actor.actorId,
        operation: actor.operation,
        order: 'learner_id:asc',
      },
    };
    const cursor = decodeListCursorId(query.cursor, binding);
    await loadScopedAssessment(this.prisma, actor, query.assessment_id);
    const limit = Math.min(Math.max(query.limit ?? DEFAULT_LIMIT, 1), 100);
    const policy = await loadSignedPolicyStages(this.prisma, actor);
    const versions = await loadReviewQueueVersions(
      this.prisma,
      actor,
      query.assessment_id,
      limit,
      cursor,
    );
    const page = versions.slice(0, limit);
    const learnerIds = page.map((v) => v.learner_id);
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
    const items = page.map((version) => ({
      learner_name: null as string | null,
      version: toGradeVersionView(version),
      actor_is_preparer: prepared.has(version.learner_id),
      reviews: reviews.get(version.learner_id) ?? [],
    }));
    return {
      policy,
      items,
      pagination: 'LIVE_KEYSET' as const,
      next_cursor:
        versions.length > limit
          ? encodeListCursor(page[page.length - 1].learner_id, binding)
          : null,
    };
  }
}
