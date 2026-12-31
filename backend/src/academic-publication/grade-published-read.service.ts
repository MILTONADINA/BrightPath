import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import { loadScopedAssessment } from './grade-target.helper';
import {
  loadClassName,
  loadLearnerNames,
} from './grade-awaiting-publication-names.helper';
import { toGradeVersionView } from './grade-version-view.helper';
import { versionScope } from './grade-version-store.helper';
import {
  AcademicPublicationHistoryQueryDto,
  AcademicPublicationPublishedQueryDto,
} from './dto/academic-publication-grade-read.dto';

const DEFAULT_LIMIT = 25;

/**
 * Staff reads of the published projection and of authorized history
 * (FR-001, FR-009, FR-011, FR-018). The published list shows ONE current state
 * per learner — withdrawn and unpublished versions never appear — and carries
 * no rank, position, ability, risk or progression field. Lists are keyset
 * paginated (LIVE_KEYSET), at most 100 rows.
 */
@Injectable()
export class GradePublishedReadService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublished(
    actor: AcademicActor,
    query: AcademicPublicationPublishedQueryDto,
  ) {
    const target = await loadScopedAssessment(
      this.prisma,
      actor,
      query.assessment_id,
    );
    const limit = query.limit ?? DEFAULT_LIMIT;
    const projections = await this.prisma.grade_current_projections.findMany({
      where: {
        ...versionScope(actor),
        assessment_id: query.assessment_id,
        state: 'PUBLISHED',
        ...(query.cursor ? { learner_id: { gt: query.cursor } } : {}),
      },
      orderBy: { learner_id: 'asc' },
      take: limit + 1,
      select: {
        learner_id: true,
        current_version_id: true,
        projection_version: true,
      },
    });
    const page = projections.slice(0, limit);
    const versions = await this.prisma.grade_versions.findMany({
      where: {
        ...versionScope(actor),
        id: { in: page.map((p) => p.current_version_id) },
        state: 'PUBLISHED',
      },
      take: limit,
    });
    const byId = new Map(versions.map((v) => [v.id, v]));
    // FR-024: names only for rows this caller is shown, in their school.
    const names = await loadLearnerNames(
      this.prisma,
      actor,
      [...byId.values()].map((v) => v.learner_id),
    );
    const className = await loadClassName(
      this.prisma,
      actor,
      target.classReferenceId,
    );
    const items = page.flatMap((projection) => {
      const version = byId.get(projection.current_version_id);
      if (!version) return [];
      const view = toGradeVersionView(version);
      return [
        {
          learner_id: view.learner_id,
          learner_name: names.get(view.learner_id) ?? null,
          class_name: className,
          assessment_id: view.assessment_id,
          grade_version_id: view.id,
          version: view.version,
          value: view.value,
          value_status: view.value_status,
          max_value: view.max_value,
          projection_version: projection.projection_version,
        },
      ];
    });
    return {
      items,
      pagination: 'LIVE_KEYSET' as const,
      next_cursor:
        projections.length > limit ? page[page.length - 1].learner_id : null,
    };
  }

  async history(
    actor: AcademicActor,
    learnerId: string,
    query: AcademicPublicationHistoryQueryDto,
  ) {
    await loadScopedAssessment(this.prisma, actor, query.assessment_id);
    const limit = query.limit ?? DEFAULT_LIMIT;
    const rows = await this.prisma.grade_versions.findMany({
      where: {
        ...versionScope(actor),
        assessment_id: query.assessment_id,
        learner_id: learnerId,
        ...(query.before_version
          ? { version: { lt: query.before_version } }
          : {}),
      },
      orderBy: { version: 'desc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    return {
      items: page.map(toGradeVersionView),
      pagination: 'LIVE_KEYSET' as const,
      next_before_version:
        rows.length > limit ? page[page.length - 1].version : null,
    };
  }
}
