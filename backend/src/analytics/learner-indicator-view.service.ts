import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import {
  PARTICIPATION_COLLECTION,
  assertCollectionActive,
} from './lms-analytics-policy-guard.helper';
import {
  PARTICIPATION_INDICATOR_STORE,
  type IndicatorScope,
  type ParticipationIndicatorStore,
} from './participation-indicators.service';
import { sectionsTaughtNow } from './teaching-now.helper';

const PAGE = 100;
const SECTION_BOUND = 500;

/** Why the person may see the learner; written to the audit row. */
export type ViewBasis = 'TEACHES_LEARNER' | 'WELFARE_GRANT';

const strings = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string')
    : [];

/**
 * Feature 63 FR-023 (J062): the stored values of approved indicator
 * definitions for one learner. No score, level or prediction. Every query
 * carries the tenant and the school because the backend bypasses RLS.
 */
@Injectable()
export class LearnerIndicatorViewService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PARTICIPATION_INDICATOR_STORE)
    private readonly store: ParticipationIndicatorStore,
  ) {}

  async learners(
    scope: IndicatorScope,
    actorId: string,
    basis: ViewBasis,
    cursor?: string,
  ) {
    const within = await this.visible(scope, actorId, basis);
    const rows = await this.prisma.students.findMany({
      where: { ...within, ...(cursor ? { id: { gt: cursor } } : {}) },
      select: {
        id: true,
        first_name: true,
        middle_name: true,
        last_name: true,
        admission_number: true,
      },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    });
    const page = rows.slice(0, PAGE);
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: page.map((row) => ({
        id: row.id,
        full_name: [row.first_name, row.middle_name, row.last_name]
          .filter(Boolean)
          .join(' '),
        admission_number: row.admission_number,
      })),
      next_cursor: rows.length > PAGE ? page[page.length - 1].id : null,
    };
  }

  async indicators(
    scope: IndicatorScope,
    actorId: string,
    basis: ViewBasis,
    studentId: string,
  ) {
    const within = await this.visible(scope, actorId, basis);
    const learner = await this.prisma.students.findFirst({
      where: { AND: [within, { id: studentId }] },
      select: { id: true },
    });
    if (!learner) throw new NotFoundException('Learner not found');
    assertCollectionActive(
      await this.store.collectionAvailability(scope, PARTICIPATION_COLLECTION),
    );
    const data = await this.values(scope, studentId);
    // The opening is recorded before anything is shown; a failure shows nothing.
    await this.prisma.audit_logs.create({
      data: {
        tenant_id: scope.tenantId,
        user_id: actorId,
        school_id: scope.organizationId,
        action: 'READ',
        resource_type: 'learner_indicator_view',
        resource_id: studentId,
        changes: { basis },
        status: 'success',
      },
    });
    return { data };
  }

  /** The learners this person may open: the school's, or those taught now. */
  private async visible(
    { tenantId, organizationId }: IndicatorScope,
    actorId: string,
    basis: ViewBasis,
  ): Promise<Prisma.studentsWhereInput> {
    const school: Prisma.studentsWhereInput = {
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    };
    if (basis === 'WELFARE_GRANT') return school;
    const sections = await sectionsTaughtNow(
      this.prisma,
      tenantId,
      actorId,
      SECTION_BOUND,
    );
    // Past the bound nothing is listed, rather than a part of it.
    const enrolled = sections?.length
      ? await this.prisma.student_enrollments.findMany({
          where: {
            tenant_id: tenantId,
            class_section_id: { in: sections },
            status: { in: ENROLLED_STATUSES },
            deleted_at: null,
            academic_years: { is: { tenant_id: tenantId, is_current: true } },
            students: {
              is: { tenant_id: tenantId, organization_id: organizationId },
            },
          },
          select: { student_id: true },
          distinct: ['student_id'],
          take: 2001,
        })
      : [];
    const ids = enrolled.length > 2000 ? [] : enrolled.map((e) => e.student_id);
    return { AND: [school, { id: { in: ids } }] };
  }

  /** Newest first, approved definitions only. */
  private async values(
    { tenantId, organizationId }: IndicatorScope,
    studentId: string,
  ) {
    const scope = { tenant_id: tenantId, organization_id: organizationId };
    const definitions =
      await this.prisma.participation_indicator_definitions.findMany({
        where: { ...scope, approved_by: { not: null } },
        select: { id: true, code: true, version_no: true, inputs: true },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: 500,
      });
    const byId = new Map(definitions.map((d) => [d.id, d]));
    const rows = await this.prisma.participation_indicator_values.findMany({
      where: {
        ...scope,
        student_id: studentId,
        definition_id: { in: [...byId.keys()] },
      },
      orderBy: [{ window_end: 'desc' }, { id: 'desc' }],
      take: PAGE,
    });
    return rows.map((row) => {
      const definition = byId.get(row.definition_id)!;
      const completeness = (row.completeness ?? {}) as Record<string, unknown>;
      return {
        value_id: row.id,
        code: definition.code,
        version: definition.version_no,
        sources: strings(definition.inputs),
        value: row.value === null ? null : String(row.value),
        missing: strings(completeness.missing),
        stale: strings(completeness.stale),
        window_start: row.window_start.toISOString(),
        window_end: row.window_end.toISOString(),
        computed_at: row.created_at.toISOString(),
      };
    });
  }
}
