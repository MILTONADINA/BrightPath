import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ProjectionSourceRow } from '../reports/network-projection.helper';
import type {
  ReportProjectionDefinition,
  ReportSourceQuery,
} from '../reports/report-projection.registry';

/**
 * Feature 01 FR-020 (BP-REPORT-VIEW-001, journey J008 mean score): one row per
 * assessment and school with at least one currently published grade. Figures
 * are computed in the database over the whole published set, never over a
 * page. No weighting, percentage, pass rate, rank or learner field.
 */
export const MEAN_SCORE_REPORT = 'assessment-mean-scores';

interface MeanScoreRow {
  assessment_id: string;
  organization_id: string;
  assessment_name: string | null;
  subject_name: string | null;
  published_count: number;
  scored_count: number;
  mean_score: string | null;
  lowest_max: string;
  highest_max: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A row is one assessment in one school, so the seek position names both. */
function seekAfter(seekId: string | null): Prisma.Sql {
  if (seekId === null) return Prisma.empty;
  const [assessment, organization, ...rest] = seekId.split(':');
  if (rest.length || !UUID.test(assessment) || !UUID.test(organization ?? '')) {
    throw new DomainException(
      ErrorCode.PAGE_CURSOR_INVALID,
      'This page cursor is not valid for this query. Run the query again.',
    );
  }
  return Prisma.sql`AND (p.assessment_id, p.organization_id) >= (${assessment}::uuid, ${organization}::uuid)`;
}

function meanStatus(row: MeanScoreRow): string {
  if (row.lowest_max !== row.highest_max) return 'MIXED_MAXIMUM';
  return row.scored_count === 0 ? 'NO_ENTERED_VALUE' : 'CALCULATED';
}

function toSourceRow(row: MeanScoreRow, tenantId: string): ProjectionSourceRow {
  const status = meanStatus(row);
  return {
    id: `${row.assessment_id}:${row.organization_id}`,
    tenant_id: tenantId,
    organization_id: row.organization_id,
    currency: null,
    amount: null,
    detail: {
      assessment_name: row.assessment_name,
      subject_name: row.subject_name,
      published_count: row.published_count,
      scored_count: row.scored_count,
      not_entered_count: row.published_count - row.scored_count,
      max_value: status === 'MIXED_MAXIMUM' ? null : row.highest_max,
      mean_score: status === 'CALCULATED' ? row.mean_score : null,
      mean_status: status,
      mean_rounding: 'HALF_UP_2DP',
      decision_use: 'NONE',
    },
  };
}

export const meanScoreReportProjection: ReportProjectionDefinition = {
  name: MEAN_SCORE_REPORT,
  capability: `report.view.${MEAN_SCORE_REPORT}`,
  requiredAuthority: null,
  async readSource(prisma, query: ReportSourceQuery) {
    if (query.organizationIds.length === 0) return [];
    const schools = Prisma.join(
      query.organizationIds.map((id) => Prisma.sql`${id}::uuid`),
    );
    const rows = await prisma.$queryRaw<MeanScoreRow[]>(Prisma.sql`
      SELECT p.assessment_id, p.organization_id,
        COALESCE(max(a.name), max(d.component_key)) AS assessment_name,
        max(s.name) AS subject_name,
        count(*)::int AS published_count,
        count(v.value)::int AS scored_count,
        round(avg(v.value), 2)::text AS mean_score,
        trim_scale(min(v.max_value))::text AS lowest_max,
        trim_scale(max(v.max_value))::text AS highest_max
      FROM public.grade_current_projections p
      JOIN public.grade_versions v
        ON v.id = p.current_version_id AND v.tenant_id = p.tenant_id
        AND v.organization_id = p.organization_id AND v.state = 'PUBLISHED'
      LEFT JOIN public.assessment_definitions d
        ON d.id = p.assessment_id AND d.tenant_id = p.tenant_id
        AND d.organization_id = p.organization_id
      LEFT JOIN public.assessments a
        ON a.id = p.assessment_id AND a.tenant_id = p.tenant_id
        AND (a.organization_id IS NULL OR a.organization_id = p.organization_id)
      LEFT JOIN public.subjects s
        ON s.id = COALESCE(d.subject_id, a.subject_id) AND s.tenant_id = p.tenant_id
      WHERE p.tenant_id = ${query.tenantId}::uuid
        AND p.organization_id IN (${schools})
        AND p.state = 'PUBLISHED'
        AND p.updated_at <= ${query.asOf}::timestamptz
        AND a.deleted_at IS NULL
        ${seekAfter(query.seekId)}
      GROUP BY p.assessment_id, p.organization_id
      ORDER BY p.assessment_id, p.organization_id
      LIMIT ${query.take}`);
    return rows.map((row) => toSourceRow(row, query.tenantId));
  },
};
