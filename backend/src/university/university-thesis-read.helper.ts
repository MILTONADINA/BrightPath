/**
 * Feature 77 FR-025 (owner-decisions record O81): the institution's thesis
 * figures and lists, read from research_thesis_submissions only. Old
 * thesis_submissions rows are neither read nor imported.
 *
 * One thesis is one research project with a submission, so each statement
 * starts from the project's version 1 row. Every statement predicates the
 * tenant and, for a school-scoped caller, the school of the project's current
 * programme (FR-022).
 */
import { Prisma } from '@prisma/client';
import { schoolCivilDay } from '../common/graph-domain-persistence-policy-helper';
import { isValidIanaTimezone } from '../common/decorators/is-iana-timezone.decorator';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';

type Reader = Pick<PrismaService, '$queryRaw'>;

export interface ThesisFilter {
  readonly tenantId: string;
  readonly scope: ActorOrganizationScope;
  /** Only theses with no research result recorded. */
  readonly pendingOnly?: boolean;
}

interface ThesisRow {
  project_id: string;
  title: string;
  first_name: string;
  last_name: string;
  submitted_at: Date;
  policy_zone: string | null;
  tenant_zone: string | null;
  has_result: boolean;
  has_examiner: boolean;
}

// A fact belongs to its project, whichever school stamped it: a programme can
// move between submission and result (FR-025). The caller's school bound is on
// the project, in thesisWhere.
const HAS_RESULT = Prisma.sql`EXISTS (
  SELECT 1 FROM public.research_results r
  WHERE r.tenant_id = s.tenant_id AND r.project_id = s.project_id)`;

const HAS_EXAMINER = Prisma.sql`EXISTS (
  SELECT 1 FROM public.examiner_appointments a
  WHERE a.tenant_id = s.tenant_id AND a.project_id = s.project_id)`;

/** Shared by the count and the page, so their totals cannot disagree. */
const THESES = Prisma.sql`
  FROM public.research_thesis_submissions s
  JOIN public.research_projects p
    ON p.id = s.project_id AND p.tenant_id = s.tenant_id
  JOIN public.student_program_enrollments e
    ON e.id = p.student_program_enrollment_id AND e.tenant_id = s.tenant_id
  JOIN public.students st
    ON st.id = e.student_id AND st.tenant_id = s.tenant_id`;

function thesisWhere({ tenantId, scope, pendingOnly }: ThesisFilter) {
  // The project's current programme names its school, as on the write path, so
  // a school a thesis moved away from reads nothing of it (FR-022, FR-025).
  // An empty school list matches no row: no school means no thesis.
  const school = scope.tenantWide
    ? Prisma.empty
    : Prisma.sql`AND EXISTS (
      SELECT 1 FROM public.programs pg
      WHERE pg.id = e.program_id AND pg.tenant_id = s.tenant_id
        AND pg.organization_id = ANY(${[...scope.organizationIds]}::uuid[]))`;
  const pending = pendingOnly
    ? Prisma.sql`AND NOT ${HAS_RESULT}`
    : Prisma.empty;
  return Prisma.sql`WHERE s.tenant_id = ${tenantId}::uuid AND s.version = 1 ${school} ${pending}`;
}

function thesisView(row: ThesisRow) {
  let status = 'submitted';
  if (row.has_examiner) status = 'under_review';
  if (row.has_result) status = 'result_issued';
  // A zone stored before validation must not make the whole list throw.
  const zone =
    [row.policy_zone, row.tenant_zone].find(isValidIanaTimezone) ?? 'UTC';
  return {
    id: row.project_id,
    title: row.title,
    status,
    submission_date: schoolCivilDay(row.submitted_at, zone),
    students: { first_name: row.first_name, last_name: row.last_name },
  };
}

export async function countTheses(
  prisma: Reader,
  filter: ThesisFilter,
): Promise<number> {
  const rows = await prisma.$queryRaw<{ total: number }[]>(
    Prisma.sql`SELECT count(*)::int AS total ${THESES} ${thesisWhere(filter)}`,
  );
  return rows[0]?.total ?? 0;
}

/** Theses, the most recently submitted version first. */
export async function findTheses(
  prisma: Reader,
  filter: ThesisFilter,
  window: { readonly skip: number; readonly take: number },
) {
  const rows = await prisma.$queryRaw<ThesisRow[]>(Prisma.sql`
    SELECT p.id AS project_id, p.title, st.first_name, st.last_name,
      latest.created_at AS submitted_at,
      policy.timezone AS policy_zone, t.timezone AS tenant_zone,
      ${HAS_RESULT} AS has_result,
      ${HAS_EXAMINER} AS has_examiner
    ${THESES}
    JOIN public.tenants t ON t.id = s.tenant_id
    JOIN LATERAL (
      SELECT l.created_at, l.organization_id
      FROM public.research_thesis_submissions l
      WHERE l.tenant_id = s.tenant_id AND l.project_id = s.project_id
      ORDER BY l.version DESC LIMIT 1
    ) latest ON TRUE
    LEFT JOIN LATERAL (
      SELECT tp.timezone FROM public.research_school_time_policies tp
      WHERE tp.tenant_id = s.tenant_id
        AND tp.organization_id = latest.organization_id
      ORDER BY tp.recorded_at DESC, tp.id DESC LIMIT 1
    ) policy ON TRUE
    ${thesisWhere(filter)}
    ORDER BY latest.created_at DESC, p.id DESC
    LIMIT ${window.take} OFFSET ${window.skip}`);
  return rows.map(thesisView);
}
