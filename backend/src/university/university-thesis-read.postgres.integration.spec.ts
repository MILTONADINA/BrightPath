/**
 * Feature 77 FR-025 (owner-decisions record O81): the DVC thesis figures and
 * lists are read from research_thesis_submissions only. Runs against a local
 * PostgreSQL database carrying the whole migration chain, through the same
 * functions the DVC routes call and the real PrismaService. Old
 * thesis_submissions rows are seeded beside the new ones to prove they are
 * neither counted nor listed.
 */
import type { Pool } from 'pg';
import {
  commitAsReplica,
  describeGuardedHistory,
  fixtureId,
  guardedHistoryDatabaseUrl,
  openPool,
  registerAdmissionCase,
} from '../common/guarded-history-postgres.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  universityDvcStats,
  universityThesisSubmissions,
} from './university-dvc-dashboard.helper';
import { dvcPendingPage } from './university-dvc-pending.helper';

const id = (n: number) => fixtureId(7725, n);
const [T1, T2] = [id(1), id(2)];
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
        repeat('${n}', 64), 'receipt-${n}', '${ACTOR}', '${id(500 + n)}', repeat('a', 64), '${createdAt}');`;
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
const removeRows =
  tables
    .map(
      (t) => `DELETE FROM public.${t} WHERE tenant_id IN ('${T1}', '${T2}');`,
    )
    .join('\n') + `DELETE FROM public.tenants WHERE id IN ('${T1}', '${T2}');`;

const fixtures = [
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

registerAdmissionCase('FR-025 thesis reads');

describeGuardedHistory(
  'FR-025: thesis figures and lists come from research_thesis_submissions only',
  () => {
    let pool: Pool;
    let prisma: PrismaService;
    beforeAll(async () => {
      pool = openPool();
      await commitAsReplica(pool, removeRows + fixtures);
      process.env.DATABASE_URL = guardedHistoryDatabaseUrl();
      prisma = new PrismaService();
      await prisma.$connect();
    });
    afterAll(async () => {
      await prisma.$disconnect();
      await commitAsReplica(pool, removeRows);
      await pool.end();
    });

    const pending = (
      scope: UniversityAuthorizationContext,
      page: number,
      limit: number,
    ) =>
      dvcPendingPage(
        prisma,
        scope.tenantId,
        'thesis',
        { page, limit },
        scope.organizationScope,
      );

    it.each([
      ['tenant-wide', T1, null, 4, 3],
      ['school one', T1, [S1], 3, 2],
      ['school two', T1, [S2], 1, 1],
      ['the other tenant', T2, null, 1, 1],
    ])(
      'counts one thesis per project for %s',
      async (_label, tenant, schools, total, waiting) => {
        const stats = await universityDvcStats(
          prisma,
          context(tenant, schools),
        );
        expect(stats.thesisSubmissions).toBe(total);
        expect(stats.pendingTheses).toBe(waiting);
      },
    );

    it('lists the new model newest first with status and school-local day', async () => {
      await expect(
        universityThesisSubmissions(prisma, context(T1, null)),
      ).resolves.toEqual(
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
      const rows = await universityThesisSubmissions(prisma, context(T1, [S2]));
      expect(rows.map((row) => row.id)).toEqual([P4]);
      await expect(
        universityThesisSubmissions(prisma, context(T1, [])),
      ).resolves.toEqual([]);
      await expect(
        universityDvcStats(prisma, context(T1, [])),
      ).resolves.toMatchObject({ thesisSubmissions: 0, pendingTheses: 0 });
    });

    it('pages the pending queue over theses without a result', async () => {
      const first = await pending(context(T1, null), 1, 2);
      const second = await pending(context(T1, null), 2, 2);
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
      const page = await pending(context(T1, [S1]), 1, 25);
      expect(page.items.map((row) => row.id)).toEqual([P1, P2]);
      expect(page.meta.total).toBe(2);
    });
  },
);
