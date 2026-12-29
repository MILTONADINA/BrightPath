/**
 * Feature 77 FR-025: the database fixtures and cases of the DVC thesis reads,
 * run by two specs: university-thesis-read.pglite.spec.ts (every backend test
 * run, on a minimal schema) and
 * university-thesis-read.postgres.integration.spec.ts (the whole migration
 * chain). Old thesis_submissions rows are seeded beside the new ones to prove
 * they are neither counted nor listed.
 */
import { fixtureId } from '../common/guarded-history-postgres.spec-helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type {
  universityDvcStats,
  universityThesisSubmissions,
} from './university-dvc-dashboard.helper';
import type { dvcPendingPage } from './university-dvc-pending.helper';

export interface ThesisReads {
  stats(
    context: UniversityAuthorizationContext,
  ): ReturnType<typeof universityDvcStats>;
  theses(
    context: UniversityAuthorizationContext,
  ): ReturnType<typeof universityThesisSubmissions>;
  pending(
    context: UniversityAuthorizationContext,
    page: number,
    limit: number,
  ): ReturnType<typeof dvcPendingPage>;
}

const id = (n: number) => fixtureId(7725, n);
export const [T1, T2] = [id(1), id(2)];
const [S1, S2, S3] = [id(11), id(12), id(13)];
const ACTOR = id(20);
const [PR1, PR2, PR3] = [id(31), id(32), id(33)];
const [P1, P2, P3, P4, P5, P6] = [1, 2, 3, 4, 5, 6].map((n) => id(100 + n));

/** One student, one enrolment and one research project per fixture project. */
function project(
  n: number,
  tenant: string,
  school: string,
  program: string,
): string {
  return `
    INSERT INTO public.students
      (id, tenant_id, organization_id, admission_number, first_name, last_name)
      VALUES ('${id(200 + n)}', '${tenant}', '${school}', 'FR025-${n}', 'Learner', 'Number${n}');
    INSERT INTO public.student_program_enrollments
      (id, tenant_id, student_id, program_id, admission_year, expected_completion_year, registration_number)
      VALUES ('${id(300 + n)}', '${tenant}', '${id(200 + n)}', '${program}', 2025, 2027, 'FR025-REG-${n}');
    INSERT INTO public.research_projects
      (id, tenant_id, student_program_enrollment_id, title, research_type, supervisor_id)
      VALUES ('${id(100 + n)}', '${tenant}', '${id(300 + n)}', 'Thesis ${n}', 'thesis', '${ACTOR}');`;
}

function submission(
  n: number,
  tenant: string,
  school: string,
  projectId: string,
  version: number,
  createdAt: string,
): string {
  return `
    INSERT INTO public.research_thesis_submissions
      (id, tenant_id, organization_id, project_id, version, content_digest, receipt_id, submitted_by, intent_id, intent_digest, created_at)
      VALUES ('${id(400 + n)}', '${tenant}', '${school}', '${projectId}', ${version},
        repeat('${n % 10}', 64), 'receipt-${n}', '${ACTOR}', '${id(500 + n)}', repeat('a', 64), '${createdAt}');`;
}

function result(n: number, tenant: string, school: string, projectId: string) {
  return `
    INSERT INTO public.research_results
      (id, tenant_id, organization_id, project_id, version, outcome_label, reasons, award_projection, issued_by, intent_id, intent_digest)
      VALUES ('${id(600 + n)}', '${tenant}', '${school}', '${projectId}', 1, 'Fail', '["Board minute"]',
        'rule_not_configured', '${ACTOR}', '${id(700 + n)}', repeat('a', 64));`;
}

/** An old-model row. Its status would have counted as pending before FR-025. */
function legacy(n: number): string {
  return `
    INSERT INTO public.thesis_submissions
      (id, tenant_id, student_id, program_id, title, thesis_type, supervisor_id, status, grade)
      VALUES ('${id(800 + n)}', '${T1}', '${id(201)}', '${PR1}', 'Old thesis ${n}', 'masters', '${ACTOR}', 'submitted', 'A');`;
}

// Adverse tenants, apart from the counts above: moved schools, a foreign
// tenant's rows naming this tenant's theses, cross-tenant links, bad zones.
const [TM, TF, TZ, TY] = [id(3), id(4), id(5), id(6)];
const [SA, SB, SC, SD] = [id(14), id(15), id(16), id(17)];
const PR4 = id(34);
const [M1, M2, M3, M4] = [111, 112, 113, 115].map((n) => id(n));
const [Z1, Y1] = [id(117), id(118)];
const tenantIds = [T1, T2, TM, TF, TZ, TY].map((t) => `'${t}'`).join(', ');

function examiner(
  n: number,
  tenant: string,
  school: string,
  projectId: string,
) {
  return `
    INSERT INTO public.examiner_appointments
      (id, tenant_id, organization_id, project_id, examiner_id, external, rule_version, appointed_by, intent_id, intent_digest)
      VALUES ('${id(900 + n)}', '${tenant}', '${school}', '${projectId}', '${ACTOR}', false, 1, '${ACTOR}', '${id(940 + n)}', repeat('a', 64));`;
}

function timePolicy(
  n: number,
  tenant: string,
  school: string,
  zone: string,
  recordedAt: string,
) {
  return `
    INSERT INTO public.research_school_time_policies
      (id, tenant_id, organization_id, timezone, timezone_rule_version, intent_id, intent_digest, recorded_by, recorded_at)
      VALUES ('${id(920 + n)}', '${tenant}', '${school}', '${zone}', '2026a', '${id(930 + n)}', repeat('a', 64), '${ACTOR}', '${recordedAt}');`;
}

/** A foreign-tenant thesis whose student, enrolment or project is TM's. */
function crossLink(
  n: number,
  studentOf: string,
  enrolmentOf: string,
  projectOf: string,
) {
  return `
    INSERT INTO public.students
      (id, tenant_id, organization_id, admission_number, first_name, last_name)
      VALUES ('${id(200 + n)}', '${studentOf}', '${SA}', 'FR025-${n}', 'Other', 'Tenant${n}');
    INSERT INTO public.student_program_enrollments
      (id, tenant_id, student_id, program_id, admission_year, expected_completion_year, registration_number)
      VALUES ('${id(300 + n)}', '${enrolmentOf}', '${id(200 + n)}', '${PR4}', 2025, 2027, 'FR025-REG-${n}');
    INSERT INTO public.research_projects
      (id, tenant_id, student_program_enrollment_id, title, research_type, supervisor_id)
      VALUES ('${id(100 + n)}', '${projectOf}', '${id(300 + n)}', 'Linked ${n}', 'thesis', '${ACTOR}');
    ${submission(n, TF, SA, id(100 + n), 1, '2026-04-01T09:00:00Z')}`;
}

const adverse = [
  `INSERT INTO public.tenants (id, name, type, slug, country_code, timezone)
     VALUES ('${TM}', 'FR-025 moves', 'standalone', 'fr025-moves', 'KE', 'Africa/Nairobi'),
            ('${TF}', 'FR-025 foreign', 'standalone', 'fr025-foreign', 'KE', 'Africa/Nairobi'),
            ('${TZ}', 'FR-025 bad zone', 'standalone', 'fr025-bad-zone', 'KE', 'Foo/Bar'),
            ('${TY}', 'FR-025 bad policy', 'standalone', 'fr025-bad-policy', 'KE', 'Africa/Nairobi');`,
  project(11, TM, SA, PR4),
  project(12, TM, SA, PR4),
  project(13, TM, SA, PR4),
  project(15, TM, SA, PR4),
  // Submitted in school A; the result or the examiner is stamped school B.
  submission(11, TM, SA, M1, 1, '2026-04-03T09:00:00Z'),
  result(11, TM, SB, M1),
  submission(12, TM, SA, M2, 1, '2026-04-02T09:00:00Z'),
  examiner(12, TM, SB, M2),
  // Resubmitted in school B, which dates in America/Chicago.
  submission(13, TM, SA, M3, 1, '2026-03-01T09:00:00Z'),
  submission(14, TM, SB, M3, 2, '2026-04-02T02:00:00Z'),
  timePolicy(11, TM, SB, 'America/Chicago', '2026-01-01T00:00:00Z'),
  // Another tenant's rows naming this tenant's theses decide nothing.
  submission(15, TM, SA, M4, 1, '2026-04-01T09:00:00Z'),
  examiner(15, TF, SA, M4),
  submission(16, TF, SB, M4, 9, '2026-05-01T09:00:00Z'),
  timePolicy(12, TF, SB, 'Asia/Tokyo', '2026-12-01T00:00:00Z'),
  // Cross-tenant links: project, then enrolment, then student is TM's.
  crossLink(21, TF, TF, TM),
  crossLink(22, TF, TM, TF),
  crossLink(23, TM, TF, TF),
  // Zones stored before validation existed.
  project(17, TZ, SC, PR4),
  submission(17, TZ, SC, Z1, 1, '2026-03-04T22:30:00Z'),
  project(18, TY, SD, PR4),
  submission(18, TY, SD, Y1, 1, '2026-03-04T22:30:00Z'),
  timePolicy(13, TY, SD, 'Not/AZone', '2026-01-01T00:00:00Z'),
].join('\n');

const tables = [
  'thesis_submissions',
  'research_results',
  'examiner_appointments',
  'research_thesis_submissions',
  'research_school_time_policies',
  'research_projects',
  'student_program_enrollments',
  'students',
];
export const removeRows =
  tables
    .map((t) => `DELETE FROM public.${t} WHERE tenant_id IN (${tenantIds});`)
    .join('\n') + `DELETE FROM public.tenants WHERE id IN (${tenantIds});`;

export const fixtures = [
  `INSERT INTO public.tenants (id, name, type, slug, country_code, timezone)
     VALUES ('${T1}', 'FR-025 one', 'standalone', 'fr025-one', 'KE', 'Africa/Nairobi'),
            ('${T2}', 'FR-025 two', 'standalone', 'fr025-two', 'KE', 'Africa/Nairobi');`,
  project(1, T1, S1, PR1),
  project(2, T1, S1, PR1),
  project(3, T1, S1, PR1),
  project(4, T1, S2, PR2),
  project(5, T2, S3, PR3),
  project(6, T1, S1, PR1),
  // P1 has two versions; the later one is after midnight in Nairobi.
  submission(1, T1, S1, P1, 1, '2026-02-01T08:00:00Z'),
  submission(2, T1, S1, P1, 2, '2026-03-04T22:30:00Z'),
  submission(3, T1, S1, P2, 1, '2026-03-03T09:00:00Z'),
  submission(4, T1, S1, P3, 1, '2026-03-02T09:00:00Z'),
  submission(5, T1, S2, P4, 1, '2026-03-01T02:00:00Z'),
  submission(6, T2, S3, P5, 1, '2026-03-05T09:00:00Z'),
  ...[P2, P3].map(
    (projectId, i) => `
    INSERT INTO public.examiner_appointments
      (id, tenant_id, organization_id, project_id, examiner_id, external, rule_version, appointed_by, intent_id, intent_digest)
      VALUES ('${id(900 + i)}', '${T1}', '${S1}', '${projectId}', '${ACTOR}', false, 1, '${ACTOR}', '${id(910 + i)}', repeat('a', 64));`,
  ),
  result(3, T1, S1, P3),
  // A result without any submission: not a thesis.
  result(6, T1, S1, P6),
  // Another tenant's row naming P1 must not decide it.
  result(1, T2, S1, P1),
  // S2 records its own zone; the later record wins over the earlier one.
  ...[
    [1, 'Asia/Tokyo', '2026-01-01'],
    [2, 'America/Chicago', '2026-01-02'],
  ].map(
    ([n, zone, day]) => `
    INSERT INTO public.research_school_time_policies
      (id, tenant_id, organization_id, timezone, timezone_rule_version, intent_id, intent_digest, recorded_by, recorded_at)
      VALUES ('${id(920 + Number(n))}', '${T1}', '${S2}', '${zone}', '2026a', '${id(930 + Number(n))}', repeat('a', 64), '${ACTOR}', '${day}T00:00:00Z');`,
  ),
  legacy(1),
  legacy(2),
  legacy(3),
  legacy(4),
  legacy(5),
  adverse,
].join('\n');

function context(
  tenantId: string,
  organizationIds: string[] | null,
): UniversityAuthorizationContext {
  return {
    tenantId,
    userId: ACTOR,
    roleRows: [{ role: 'deputy_vice_chancellor', organization_id: null }],
    organizationScope: {
      tenantWide: organizationIds === null,
      organizationIds: organizationIds ?? [],
    },
  };
}

export function thesisReadCases(reads: ThesisReads): void {
  it.each([
    ['tenant-wide', T1, null, 4, 3],
    ['school one', T1, [S1], 3, 2],
    ['school two', T1, [S2], 1, 1],
    ['the other tenant', T2, null, 1, 1],
  ])(
    'counts one thesis per project for %s',
    async (_label, tenant, schools, total, waiting) => {
      const stats = await reads.stats(context(tenant, schools));
      expect(stats.thesisSubmissions).toBe(total);
      expect(stats.pendingTheses).toBe(waiting);
    },
  );

  it('lists the new model newest first with status and school-local day', async () => {
    await expect(reads.theses(context(T1, null))).resolves.toEqual(
      [
        [P1, 1, 'submitted', '2026-03-05'],
        [P2, 2, 'under_review', '2026-03-03'],
        [P3, 3, 'result_issued', '2026-03-02'],
        [P4, 4, 'submitted', '2026-02-28'],
      ].map(([projectId, n, status, day]) => ({
        id: projectId,
        title: `Thesis ${n}`,
        status,
        submission_date: day,
        students: { first_name: 'Learner', last_name: `Number${n}` },
      })),
    );
  });

  it('keeps the list inside the school of the caller', async () => {
    const rows = await reads.theses(context(T1, [S2]));
    expect(rows.map((row) => row.id)).toEqual([P4]);
    await expect(reads.theses(context(T1, []))).resolves.toEqual([]);
    await expect(reads.stats(context(T1, []))).resolves.toMatchObject({
      thesisSubmissions: 0,
      pendingTheses: 0,
    });
  });

  it('pages the pending queue over theses without a result', async () => {
    const first = await reads.pending(context(T1, null), 1, 2);
    const second = await reads.pending(context(T1, null), 2, 2);
    expect(first.items.map((row) => row.id)).toEqual([P1, P2]);
    expect(first.meta).toEqual({
      page: 1,
      limit: 2,
      total: 3,
      hasMore: true,
    });
    expect(second.items.map((row) => row.id)).toEqual([P4]);
    expect(second.meta.hasMore).toBe(false);
  });

  it('keeps the pending queue inside the school of the caller', async () => {
    const page = await reads.pending(context(T1, [S1]), 1, 25);
    expect(page.items.map((row) => row.id)).toEqual([P1, P2]);
    expect(page.meta.total).toBe(2);
  });

  const facts = async (context_: UniversityAuthorizationContext) =>
    (await reads.theses(context_)).map((row) => [
      row.id,
      row.status,
      row.submission_date,
    ]);

  it('reads a result and an examiner stamped with another school', async () => {
    await expect(facts(context(TM, [SA]))).resolves.toEqual([
      [M1, 'result_issued', '2026-04-03'],
      [M2, 'under_review', '2026-04-02'],
      [M4, 'submitted', '2026-04-01'],
    ]);
    await expect(reads.stats(context(TM, [SA]))).resolves.toMatchObject({
      thesisSubmissions: 3,
      pendingTheses: 2,
    });
    const page = await reads.pending(context(TM, [SA]), 1, 25);
    expect(page.items.map((row) => row.id)).toEqual([M2, M4]);
  });

  it('gives a resubmitted thesis to the school of its latest version', async () => {
    await expect(facts(context(TM, [SB]))).resolves.toEqual([
      [M3, 'submitted', '2026-04-01'],
    ]);
    await expect(reads.stats(context(TM, [SB]))).resolves.toMatchObject({
      thesisSubmissions: 1,
      pendingTheses: 1,
    });
  });

  it("ignores another tenant's examiner, version and time policy", async () => {
    await expect(facts(context(TM, null))).resolves.toEqual([
      [M1, 'result_issued', '2026-04-03'],
      [M2, 'under_review', '2026-04-02'],
      [M3, 'submitted', '2026-04-01'],
      [M4, 'submitted', '2026-04-01'],
    ]);
  });

  it('follows no project, enrolment or student link into another tenant', async () => {
    await expect(reads.theses(context(TF, null))).resolves.toEqual([]);
    await expect(reads.stats(context(TF, null))).resolves.toMatchObject({
      thesisSubmissions: 0,
      pendingTheses: 0,
    });
  });

  it.each([
    ['the tenant zone', TZ, Z1, '2026-03-04'],
    ['a school policy zone', TY, Y1, '2026-03-05'],
  ])(
    'still reads when %s is not valid',
    async (_label, tenant, thesis, day) => {
      await expect(facts(context(tenant, null))).resolves.toEqual([
        [thesis, 'submitted', day],
      ]);
      const page = await reads.pending(context(tenant, null), 1, 25);
      expect(page.items.map((row) => row.submission_date)).toEqual([day]);
    },
  );
}
