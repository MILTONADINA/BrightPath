import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import {
  loadAssessmentNames,
  loadLearnerNames,
} from './grade-awaiting-publication-names.helper';
import { GRADE_VERSION_STATES } from './grade-version-states';
import { versionScope } from './grade-version-store.helper';
import { toGradeVersionView } from './grade-version-view.helper';
import { AcademicPublicationAwaitingQueryDto } from './dto/academic-publication-awaiting.dto';

const DEFAULT_LIMIT = 25;

/**
 * FR-022: the school's grade chains whose NEWEST version is APPROVED, so it is
 * not published yet. The newest version is chosen before the state filter: an
 * older approval of a chain that has moved on must never reappear.
 */
@Injectable()
export class GradeAwaitingPublicationService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: AcademicActor, query: AcademicPublicationAwaitingQueryDto) {
    const limit = query.limit ?? DEFAULT_LIMIT;
    const scope = versionScope(actor);
    const inScope = Prisma.sql`tenant_id = ${scope.tenant_id}::uuid
        AND organization_id = ${scope.organization_id}::uuid`;
    const after = query.cursor
      ? Prisma.sql`AND (assessment_id, learner_id) > (
          SELECT assessment_id, learner_id FROM public.grade_versions
          WHERE id = ${query.cursor}::uuid AND ${inScope})`
      : Prisma.empty;
    const selected = await this.prisma.$queryRaw<{ id: string }[]>(Prisma.sql`
      SELECT id FROM (
        SELECT DISTINCT ON (assessment_id, learner_id)
          id, assessment_id, learner_id, state
        FROM public.grade_versions
        WHERE ${inScope} ${after}
        ORDER BY assessment_id, learner_id, version DESC
      ) AS latest
      WHERE state = ${GRADE_VERSION_STATES.APPROVED}
      ORDER BY assessment_id, learner_id
      LIMIT ${limit + 1}
    `);
    const ids = selected.slice(0, limit).map((row) => row.id);
    // Hydrate through Prisma to preserve Decimal and timestamptz field types.
    const rows = ids.length
      ? await this.prisma.grade_versions.findMany({
          where: { ...scope, id: { in: ids } },
          take: limit,
        })
      : [];
    const byId = new Map(rows.map((row) => [row.id, row]));
    const names = await loadAssessmentNames(this.prisma, actor, [
      ...new Set(rows.map((row) => row.assessment_id)),
    ]);
    const learners = await loadLearnerNames(this.prisma, actor, [
      ...new Set(rows.map((row) => row.learner_id)),
    ]);
    const items = ids.flatMap((id) => {
      const row = byId.get(id);
      if (!row) return [];
      return [
        {
          assessment_name:
            names.get(row.assessment_id)?.assessment_name ?? null,
          subject_name: names.get(row.assessment_id)?.subject_name ?? null,
          learner_name: learners.get(row.learner_id) ?? null,
          version: toGradeVersionView(row),
        },
      ];
    });
    return {
      items,
      pagination: 'LIVE_KEYSET' as const,
      next_cursor: selected.length > limit ? ids[ids.length - 1] : null,
    };
  }
}
