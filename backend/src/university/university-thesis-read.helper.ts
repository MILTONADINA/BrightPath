/**
 * Feature 77 FR-025 (owner-decisions record O81): the institution's thesis
 * figures and lists, read from research_thesis_submissions only. Old
 * thesis_submissions rows are neither read nor imported.
 *
 * One thesis is one research project with a submission, so each statement
 * starts from the project's version 1 row and takes its latest version `s`.
 * Every statement predicates the tenant and, for a school-scoped caller, the
 * school of that latest version (FR-022). Results and examiner appointments
 * are facts of the project, whichever school stamped them.
 */
import { Prisma } from '@prisma/client';
import { isValidIanaTimezone } from '../common/decorators/is-iana-timezone.decorator';
import { schoolCivilDay } from '../common/graph-domain-persistence-policy-helper';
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
  time_zone: string;
  tenant_time_zone: string;
  has_result: boolean;
  has_examiner: boolean;
}

const HAS_RESULT = Prisma.sql`EXISTS (
  SELECT 1 FROM public.research_results r
  WHERE r.tenant_id = s.tenant_id AND r.project_id = s.project_id)`;

const HAS_EXAMINER = Prisma.sql`EXISTS (
  SELECT 1 FROM public.examiner_appointments a
  WHERE a.tenant_id = s.tenant_id AND a.project_id = s.project_id)`;

/** Shared by the count and the page, so their totals cannot disagree. */
const THESES = Prisma.sql`
  FROM public.research_thesis_submissions versions
  JOIN LATERAL (
    SELECT l.tenant_id, l.organization_id, l.project_id, l.created_at
    FROM public.research_thesis_submissions l
    WHERE l.tenant_id = versions.tenant_id AND l.project_id = versions.project_id
    ORDER BY l.version DESC LIMIT 1
  ) s ON TRUE
  JOIN public.research_projects p
    ON p.id = versions.project_id AND p.tenant_id = versions.tenant_id
  JOIN public.student_program_enrollments e
    ON e.id = p.student_program_enrollment_id AND e.tenant_id = versions.tenant_id
  JOIN public.students st
    ON st.id = e.student_id AND st.tenant_id = versions.tenant_id`;

function thesisWhere({ tenantId, scope, pendingOnly }: ThesisFilter) {
  // An empty school list matches no row: no school means no thesis.
  const school = scope.tenantWide
    ? Prisma.empty
    : Prisma.sql`AND s.organization_id = ANY(${[...scope.organizationIds]}::uuid[])`;
  const pending = pendingOnly
    ? Prisma.sql`AND NOT ${HAS_RESULT}`
    : Prisma.empty;
  return Prisma.sql`WHERE versions.tenant_id = ${tenantId}::uuid AND versions.version = 1 ${school} ${pending}`;
}

/** A zone stored before validation must not fail the read (INV-TIME-001). */
function readableZone(row: ThesisRow): string {
  const stored = [row.time_zone, row.tenant_time_zone];
  return stored.find(isValidIanaTimezone) ?? 'UTC';
}

function thesisView(row: ThesisRow) {
  let status = 'submitted';
  if (row.has_examiner) status = 'under_review';
  if (row.has_result) status = 'result_issued';
  return {
    id: row.project_id,
    title: row.title,
    status,
    submission_date: schoolCivilDay(row.submitted_at, readableZone(row)),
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
      s.created_at AS submitted_at,
      COALESCE(policy.timezone, t.timezone) AS time_zone,
      t.timezone AS tenant_time_zone,
      ${HAS_RESULT} AS has_result,
      ${HAS_EXAMINER} AS has_examiner
    ${THESES}
    JOIN public.tenants t ON t.id = versions.tenant_id
    LEFT JOIN LATERAL (
      SELECT tp.timezone FROM public.research_school_time_policies tp
      WHERE tp.tenant_id = versions.tenant_id
        AND tp.organization_id = s.organization_id
      ORDER BY tp.recorded_at DESC, tp.id DESC LIMIT 1
    ) policy ON TRUE
    ${thesisWhere(filter)}
    ORDER BY s.created_at DESC, p.id DESC
    LIMIT ${window.take} OFFSET ${window.skip}`);
  return rows.map(thesisView);
}
