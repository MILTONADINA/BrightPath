/**
 * Feature 77 FR-025 (owner-decisions record O81): the DVC thesis figures and
 * lists are read from research_thesis_submissions only. Runs against a local
 * PostgreSQL database carrying the whole migration chain, through the same
 * functions the DVC routes call and the real PrismaService. Old
 * thesis_submissions rows are seeded beside the new ones to prove they are
 * neither counted nor listed.
 */
import {
  ExecutionContext,
  Global,
  type INestApplication,
  Module,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Pool } from 'pg';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ACTIVE_RELEASE_PROFILE_PROVIDER } from '../common/active-release-profile';
import { FamilyRouteAdmissionMiddleware } from '../common/family-route-admission.middleware';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { UniversityModule } from './university.module';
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
  universityResearchProjects,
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

/** The programme whose school is the current school of a project. */
const programme = (programId: string, tenant: string, school: string) => `
    INSERT INTO public.programs
      (id, tenant_id, organization_id, program_code, program_name, program_type, duration_years)
      VALUES ('${programId}', '${tenant}', '${school}', 'P-${programId.slice(-6)}', 'Programme', 'masters', 2);`;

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
  'programs',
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
  programme(PR1, T1, S1),
  programme(PR2, T1, S2),
  programme(PR3, T2, S3),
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

// A second pair of tenants: rows that one predicate keeps out, and rows of
// another school that must count. Project n is id(1100 + n).
const [T3, T4] = [id(3), id(4)];
const [S4, S5, S6, S7, S8] = [id(14), id(15), id(16), id(17), id(18)];
const cross = (n: number) => id(1100 + n);
// Tenant three's programmes of school four and five, and a programme of tenant
// four that names school four.
const [PG_A, PG_B, PG_FOREIGN] = [id(40), id(41), id(42)];
// Schools ten and eleven record different zones; a project moved between them.
const [S10, S11] = [id(43), id(44)];
const [PG_TEN, PG_ELEVEN] = [id(45), id(46)];
const learner = (n: number, tenant: string, school: string) => `
    INSERT INTO public.students
      (id, tenant_id, organization_id, admission_number, first_name, last_name)
      VALUES ('${id(1200 + n)}', '${tenant}', '${school}', 'CROSS-${n}', 'Learner', 'Cross${n}');`;
const enrolment = (n: number, tenant: string, programId = PG_A) => `
    INSERT INTO public.student_program_enrollments
      (id, tenant_id, student_id, program_id, admission_year, expected_completion_year, registration_number)
      VALUES ('${id(1300 + n)}', '${tenant}', '${id(1200 + n)}', '${programId}', 2025, 2027, 'CROSS-REG-${n}');`;
const thesisProject = (n: number, tenant: string) => `
    INSERT INTO public.research_projects
      (id, tenant_id, student_program_enrollment_id, title, research_type, supervisor_id)
      VALUES ('${cross(n)}', '${tenant}', '${id(1300 + n)}', 'Cross ${n}', 'thesis', '${ACTOR}');`;
const version = (
  row: number,
  tenant: string,
  school: string,
  n: number,
  number: number,
  createdAt: string,
) => `
    INSERT INTO public.research_thesis_submissions
      (id, tenant_id, organization_id, project_id, version, content_digest, receipt_id, submitted_by, intent_id, intent_digest, created_at)
      VALUES ('${id(1400 + row)}', '${tenant}', '${school}', '${cross(n)}', ${number},
        lpad('${row}', 64, 'b'), 'cross-${row}', '${ACTOR}', '${id(1500 + row)}', repeat('a', 64), '${createdAt}');`;
const examiner = (row: number, tenant: string, school: string, n: number) => `
    INSERT INTO public.examiner_appointments
      (id, tenant_id, organization_id, project_id, examiner_id, external, rule_version, appointed_by, intent_id, intent_digest)
      VALUES ('${id(1600 + row)}', '${tenant}', '${school}', '${cross(n)}', '${ACTOR}', false, 1, '${ACTOR}', '${id(1610 + row)}', repeat('a', 64));`;
const zonePolicy = (
  row: number,
  tenant: string,
  school: string,
  zone: string,
) => `
    INSERT INTO public.research_school_time_policies
      (id, tenant_id, organization_id, timezone, timezone_rule_version, intent_id, intent_digest, recorded_by, recorded_at)
      VALUES ('${id(1700 + row)}', '${tenant}', '${school}', '${zone}', '2026a', '${id(1710 + row)}', repeat('a', 64), '${ACTOR}', '2026-01-01T00:00:00Z');`;
const own = (n: number, school: string) =>
  learner(n, T3, school) + enrolment(n, T3) + thesisProject(n, T3);
const APRIL = '2026-04-01T12:00:00Z';

const crossRows = [
  `INSERT INTO public.tenants (id, name, type, slug, country_code, timezone)
     VALUES ('${T3}', 'FR-025 three', 'standalone', 'fr025-three', 'KE', 'America/Chicago'),
            ('${T4}', 'FR-025 four', 'standalone', 'fr025-four', 'KE', 'Foo/Bar');`,
  programme(PG_A, T3, S4),
  programme(PG_B, T3, S5),
  programme(PG_FOREIGN, T4, S4),
  // 1: another tenant's examiner appointment.
  own(1, S4),
  version(1, T3, S4, 1, 1, APRIL),
  examiner(1, T4, S4, 1),
  // 2: another tenant's later version.
  own(2, S4),
  version(2, T3, S4, 2, 1, APRIL),
  version(3, T4, S4, 2, 3, '2026-04-20T12:00:00Z'),
  // 3: another tenant's time policy (UTC+14) for this school.
  own(3, S6),
  version(4, T3, S6, 3, 1, APRIL),
  zonePolicy(1, T4, S6, 'Pacific/Kiritimati'),
  // 4, 5, 6: the project, the enrolment or the student is another tenant's.
  learner(4, T3, S4) + enrolment(4, T3) + thesisProject(4, T4),
  version(5, T3, S4, 4, 1, APRIL),
  learner(5, T3, S4) + enrolment(5, T4) + thesisProject(5, T3),
  version(6, T3, S4, 5, 1, APRIL),
  learner(6, T4, S4) + enrolment(6, T3) + thesisProject(6, T3),
  version(7, T3, S4, 6, 1, APRIL),
  // 7, 8, 9: the result, examiner or later version names another school.
  own(7, S4),
  version(8, T3, S4, 7, 1, APRIL),
  result(7, T3, S5, cross(7)),
  own(8, S4),
  version(9, T3, S4, 8, 1, APRIL),
  examiner(2, T3, S5, 8),
  own(9, S4),
  version(10, T3, S4, 9, 1, APRIL),
  version(11, T3, S5, 9, 2, '2026-04-15T12:00:00Z'),
  // 10: an unreal school zone; 11: an unreal tenant zone (tenant four).
  own(10, S7),
  version(12, T3, S7, 10, 1, '2026-04-02T02:00:00Z'),
  zonePolicy(2, T3, S7, 'Not/AZone'),
  learner(11, T4, S8) + enrolment(11, T4) + thesisProject(11, T4),
  version(13, T4, S8, 11, 1, '2026-04-02T02:00:00Z'),
  programme(PG_TEN, T3, S10),
  programme(PG_ELEVEN, T3, S11),
  zonePolicy(3, T3, S10, 'Asia/Tokyo'),
  zonePolicy(4, T3, S11, 'America/Chicago'),
  // 32: moved from school ten to eleven, then a version filed in eleven.
  learner(32, T3, S10) + enrolment(32, T3, PG_ELEVEN) + thesisProject(32, T3),
  version(17, T3, S10, 32, 1, '2026-03-01T12:00:00Z'),
  version(18, T3, S11, 32, 2, '2026-04-10T02:00:00Z'),
  // 33: moved the same way; its only version was filed in school ten.
  learner(33, T3, S10) + enrolment(33, T3, PG_ELEVEN) + thesisProject(33, T3),
  version(19, T3, S10, 33, 1, '2026-04-10T02:00:00Z'),
  // 30: submitted in school four, then re-anchored to a school five programme,
  // where a later version, an examiner and a result were recorded.
  learner(30, T3, S4) + enrolment(30, T3, PG_B) + thesisProject(30, T3),
  version(14, T3, S4, 30, 1, APRIL),
  version(15, T3, S5, 30, 2, '2026-04-20T12:00:00Z'),
  examiner(3, T3, S5, 30),
  result(8, T3, S5, cross(30)),
  // 31: enrolled on a programme that belongs to another tenant.
  learner(31, T3, S4) + enrolment(31, T3, PG_FOREIGN) + thesisProject(31, T3),
  version(16, T3, S4, 31, 1, APRIL),
  // 30 and 31 also stand in the research queue.
  `UPDATE public.research_projects SET status = 'submitted'
     WHERE id IN ('${cross(30)}', '${cross(31)}');`,
].join('\n');

const removeCrossRows =
  tables
    .map(
      (t) => `DELETE FROM public.${t} WHERE tenant_id IN ('${T3}', '${T4}');`,
    )
    .join('\n') + `DELETE FROM public.tenants WHERE id IN ('${T3}', '${T4}');`;

describeGuardedHistory(
  'FR-025: every tenant predicate holds and no school stamp hides a fact',
  () => {
    let pool: Pool;
    let prisma: PrismaService;
    beforeAll(async () => {
      pool = openPool();
      await commitAsReplica(pool, removeCrossRows + crossRows);
      process.env.DATABASE_URL = guardedHistoryDatabaseUrl();
      prisma = new PrismaService();
      await prisma.$connect();
    });
    afterAll(async () => {
      await prisma.$disconnect();
      await commitAsReplica(pool, removeCrossRows);
      await pool.end();
    });

    const listed = async (tenant: string, schools: string[] | null = null) =>
      universityThesisSubmissions(prisma, context(tenant, schools));
    const thesis = async (n: number, schools: string[] | null = null) =>
      (await listed(T3, schools)).find((row) => row.id === cross(n));

    it("another tenant's examiner appointment does not put a thesis under review", async () => {
      expect((await thesis(1))?.status).toBe('submitted');
    });

    it("another tenant's later version does not move the submission date", async () => {
      expect((await thesis(2))?.submission_date).toBe('2026-04-01');
    });

    it("another tenant's time policy does not set the zone", async () => {
      expect((await thesis(3))?.submission_date).toBe('2026-04-01');
    });

    it.each([
      ['project', 4],
      ['enrolment', 5],
      ['student', 6],
    ])('a %s of another tenant makes no thesis', async (_part, n) => {
      expect(await thesis(n)).toBeUndefined();
    });

    it('the school a thesis moved away from reads nothing of it', async () => {
      expect(await thesis(30, [S4])).toBeUndefined();
      const scope = context(T3, [S4]).organizationScope;
      const waiting = await dvcPendingPage(
        prisma,
        T3,
        'thesis',
        { page: 1, limit: 100 },
        scope,
      );
      expect(waiting.items.map((row) => row.id)).not.toContain(cross(30));
      const stats = await universityDvcStats(prisma, context(T3, [S4]));
      expect(stats.thesisSubmissions).toBe((await listed(T3, [S4])).length);
    });

    it('the school a thesis moved to reads it with what was recorded there', async () => {
      expect(await thesis(30, [S5])).toMatchObject({
        status: 'result_issued',
        submission_date: '2026-04-20',
      });
    });

    it('a tenant-wide caller still reads a moved thesis', async () => {
      expect((await thesis(30))?.status).toBe('result_issued');
    });

    it('a programme of another tenant puts no thesis in a school scope', async () => {
      expect(await thesis(31, [S4])).toBeUndefined();
    });

    const researchReads = async (school: string) => {
      const caller = context(T3, [school]);
      const listedProjects = await universityResearchProjects(prisma, caller);
      const waiting = await dvcPendingPage(
        prisma,
        T3,
        'research',
        { page: 1, limit: 100 },
        caller.organizationScope,
      );
      const stats = await universityDvcStats(prisma, caller);
      return {
        listed: listedProjects.map((row) => row.id),
        waiting: waiting.items.map((row) => row.id),
        total: stats.researchProjects,
        pending: stats.pendingResearch,
      };
    };

    it("a school holding only the learner reads no research project of another school's programme", async () => {
      const reads = await researchReads(S4);
      expect(reads.listed).not.toContain(cross(30));
      expect(reads.waiting).not.toContain(cross(30));
      expect(reads.waiting).toEqual([]);
      expect(reads.pending).toBe(0);
    });

    it("the school of the project's programme reads it in every research read", async () => {
      await expect(researchReads(S5)).resolves.toEqual({
        listed: [cross(30)],
        waiting: [cross(30)],
        total: 1,
        pending: 1,
      });
    });

    it('a version filed after a move is dated in the zone of the school it was filed in', async () => {
      expect((await thesis(32))?.submission_date).toBe('2026-04-09');
      expect((await thesis(32, [S11]))?.submission_date).toBe('2026-04-09');
    });

    it('a version filed before a move keeps the zone of the school it was filed in', async () => {
      expect((await thesis(33, [S11]))?.submission_date).toBe('2026-04-10');
    });

    it('a result stamped with another school decides the thesis', async () => {
      expect((await thesis(7))?.status).toBe('result_issued');
      expect((await thesis(7, [S4]))?.status).toBe('result_issued');
      const waiting = await dvcPendingPage(
        prisma,
        T3,
        'thesis',
        { page: 1, limit: 100 },
        context(T3, null).organizationScope,
      );
      expect(waiting.items.map((row) => row.id)).not.toContain(cross(7));
      expect(waiting.items.map((row) => row.id)).toContain(cross(8));
    });

    it('an examiner stamped with another school puts the thesis under review', async () => {
      expect((await thesis(8, [S4]))?.status).toBe('under_review');
    });

    it('a later version stamped with another school dates the thesis', async () => {
      expect((await thesis(9, [S4]))?.submission_date).toBe('2026-04-15');
    });

    it('an unreal school zone falls back to the tenant zone', async () => {
      expect((await thesis(10))?.submission_date).toBe('2026-04-01');
    });

    it('an unreal tenant zone falls back to UTC and the list still answers', async () => {
      await expect(listed(T4)).resolves.toMatchObject([
        { id: cross(11), submission_date: '2026-04-02' },
      ]);
    });
  },
);

// FR-016: one thesis result written through the university module as the app
// wires it, by a caller a stored capability grant admits.
const [T5, S9, PG] = [id(5), id(19), id(39)];
const [MEMBER, BYSTANDER] = [id(21), id(22)];
const RESULT_PROJECT = cross(50);

const boardRows = [
  `INSERT INTO public.tenants (id, name, type, slug, country_code, timezone)
     VALUES ('${T5}', 'FR-016 five', 'standalone', 'fr016-five', 'KE', 'Africa/Nairobi');
   INSERT INTO public.organizations (id, tenant_id, name, type)
     VALUES ('${S9}', '${T5}', 'Graduate School', 'school');
   INSERT INTO public.programs
     (id, tenant_id, organization_id, program_code, program_name, program_type, duration_years)
     VALUES ('${PG}', '${T5}', '${S9}', 'FR016', 'Soil Science', 'masters', 2);
   INSERT INTO public.research_projects
     (id, tenant_id, student_program_enrollment_id, title, research_type, supervisor_id)
     VALUES ('${RESULT_PROJECT}', '${T5}', '${id(1350)}', 'Soil moisture', 'thesis', '${ACTOR}');
   INSERT INTO public.student_program_enrollments
     (id, tenant_id, student_id, program_id, admission_year, expected_completion_year, registration_number)
     VALUES ('${id(1350)}', '${T5}', '${id(1250)}', '${PG}', 2025, 2027, 'FR016-REG');
   INSERT INTO public.research_proposal_versions
     (tenant_id, organization_id, project_id, version, content_digest, transition, provenance, actor_id, recorded_at, intent_id, intent_digest)
     VALUES ('${T5}', '${S9}', '${RESULT_PROJECT}', 1, repeat('c', 64), 'approved', 'AUTHORED', '${ACTOR}', '${APRIL}', '${id(61)}', repeat('a', 64));
   INSERT INTO public.research_capability_grants
     (tenant_id, organization_id, user_id, capability, valid_from, recorded_by)
     VALUES ('${T5}', '${S9}', '${MEMBER}', 'research.result.issue', '2026-01-01T00:00:00Z', '${ACTOR}');`,
  learner(50, T5, S9),
  version(50, T5, S9, 50, 1, APRIL),
  ...[MEMBER, BYSTANDER].map(
    (user) => `
    INSERT INTO public.users (id, email, first_name, last_name)
      VALUES ('${user}', '${user}@fr016.invalid', 'Board', 'Member');
    INSERT INTO public.profiles (id, tenant_id, organization_id)
      VALUES ('${user}', '${T5}', '${S9}');
    INSERT INTO public.user_roles (user_id, tenant_id, organization_id, role)
      VALUES ('${user}', '${T5}', '${S9}', 'registrar');`,
  ),
].join('\n');

const removeBoardRows =
  [
    'audit_logs',
    'research_capability_grants',
    'research_proposal_versions',
    'user_roles',
    'profiles',
    ...tables,
    'organizations',
  ]
    .map((t) => `DELETE FROM public.${t} WHERE tenant_id = '${T5}';`)
    .join('\n') +
  `DELETE FROM public.tenants WHERE id = '${T5}';
   DELETE FROM public.users WHERE id IN ('${MEMBER}', '${BYSTANDER}');`;

@Global()
@Module({
  providers: [ACTIVE_RELEASE_PROFILE_PROVIDER],
  exports: [ACTIVE_RELEASE_PROFILE_PROVIDER],
})
class ReleaseProfileModule {}

/** Stands in for token verification only: the authority checks are real. */
const signedIn = {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{
      headers: Record<string, string>;
      user?: { sub: string; tenant_id: string };
    }>();
    request.user = { sub: request.headers['x-test-user'], tenant_id: T5 };
    return true;
  },
};

describeGuardedHistory(
  'FR-016: a granted board member issues a thesis result through the route',
  () => {
    let pool: Pool;
    let app: INestApplication;
    // BP-TERTIARY is LATER_TRANCHE, so the module's release gate refuses every
    // university route in every runtime. That gate alone is opened here; the
    // caller's authority is decided by the stored rows.
    let releaseOpen = true;
    beforeAll(async () => {
      pool = openPool();
      // Nest binds the method at init, so the stand-in must be in place first.
      const gate: FamilyRouteAdmissionMiddleware['use'] = Reflect.get(
        FamilyRouteAdmissionMiddleware.prototype,
        'use',
      );
      jest
        .spyOn(FamilyRouteAdmissionMiddleware.prototype, 'use')
        .mockImplementation(function (
          this: FamilyRouteAdmissionMiddleware,
          req,
          res,
          next,
        ) {
          if (releaseOpen) return next();
          return gate.call(this, req, res, next);
        });
      await commitAsReplica(pool, removeBoardRows + boardRows);
      process.env.DATABASE_URL = guardedHistoryDatabaseUrl();
      const module = await Test.createTestingModule({
        imports: [ReleaseProfileModule, UniversityModule],
      })
        .overrideGuard(SupabaseGuard)
        .useValue(signedIn)
        .compile();
      app = module.createNestApplication({ logger: false });
      app.setGlobalPrefix('api/v1');
      app.useGlobalPipes(
        new ValidationPipe({
          whitelist: true,
          forbidNonWhitelisted: true,
          transform: true,
        }),
      );
      app.useGlobalFilters(new HttpExceptionFilter());
      await app.init();
    });
    afterAll(async () => {
      await app.close();
      jest.restoreAllMocks();
      await commitAsReplica(pool, removeBoardRows);
      await pool.end();
    });

    const issue = (user: string, intent: string) =>
      request(app.getHttpServer())
        .post(`/api/v1/university/research/${RESULT_PROJECT}/results`)
        .set('x-test-user', user)
        .send({
          intent_id: intent,
          outcome_label: 'Pass',
          reasons: [{ text: 'Board minute', source_ref: 'GS/2026/4' }],
        });
    const results = async () =>
      (
        await pool.query(
          'SELECT organization_id, issued_by FROM public.research_results WHERE tenant_id = $1 AND project_id = $2',
          [T5, RESULT_PROJECT],
        )
      ).rows;

    it('refuses every caller while the tertiary family is a later tranche', async () => {
      releaseOpen = false;
      const response = await issue(MEMBER, id(64));
      releaseOpen = true;
      expect(response.body).toMatchObject({
        error: { code: 'RELEASE.OPERATION.DISABLED' },
      });
      expect(await results()).toEqual([]);
    });

    it('refuses the same role with no stored grant and writes nothing', async () => {
      const response = await issue(BYSTANDER, id(62));
      expect(response.body).toMatchObject({
        error: { code: 'RESEARCH.AUTHORITY.MISSING' },
      });
      expect(response.status).toBe(403);
      expect(await results()).toEqual([]);
    });

    it('records the result for the holder of the stored grant, and the thesis shows it', async () => {
      const response = await issue(MEMBER, id(63));
      expect({ status: response.status, body: response.body }).toMatchObject({
        status: 201,
      });
      expect(await results()).toEqual([
        { organization_id: S9, issued_by: MEMBER },
      ]);
      const [listed] = await universityThesisSubmissions(
        app.get(PrismaService),
        context(T5, null),
      );
      expect(listed).toMatchObject({
        id: RESULT_PROJECT,
        status: 'result_issued',
      });
    });
  },
);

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
