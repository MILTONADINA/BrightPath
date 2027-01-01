/**
 * Feature 96 FR-013..FR-016 and INV-TENANCY-003, on the whole migration chain:
 * a learner enrolled through the two operations the portal screen calls, then
 * read by the attendance roster, the grade roster, fee obligations, the student
 * list and withdrawal. Only the school capability grants and authentication are
 * stood in for. One learner's cohort has a published section link, one has not.
 */
import { randomUUID } from 'node:crypto';
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import type { AcademicActor } from '../academic-publication/academic-publication-actor.helper';
import { loadRosterLearnerIds } from '../academic-publication/grade-target.helper';
import { loadConfiguredRoster } from '../attendance/attendance-configured-session.helper';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ACADEMIC_PUBLICATION_OPERATIONS } from '../common/capabilities/academic-publication.capabilities';
import {
  narrowToNamedSchool,
  studentListScopeWhere,
} from '../common/student-list-scope.helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { EnrolmentExitReadGuard } from '../enrollments/enrolment-exit-read.guard';
import { EnrolmentExitController } from '../enrollments/enrolment-exit.controller';
import { EnrolmentExitService } from '../enrollments/enrolment-exit.service';
import { EnrolmentCreateService } from '../enrolment-create/enrolment-create.service';
import { EnrolmentPrerequisiteService } from '../enrolment-create/enrolment-prerequisite.service';
import {
  captureBatch,
  processPendingChunk,
} from '../finance-collection/obligations/finance-obligation-batch-write.helper';
import { FinanceObligationPayerSource } from '../finance-collection/obligations/finance-obligation-payer.helper';
import { PrismaService } from '../prisma/prisma.service';
import { listStudentsPage } from '../students/students-list-page.helper';
import {
  publishLink,
  seedCohort,
  seedFeeVersion,
  seedSchool,
  seedStudent,
  seedTenant,
  seedUser,
  startChainDb,
  type SeededSchool,
} from './enrolment-read-db.spec-helper';

const granted: string[] = [];
jest.mock('../auth/role-grants/school-capability-grants.helper', () => {
  const actual = jest.requireActual<object>(
    '../auth/role-grants/school-capability-grants.helper',
  );
  return {
    ...actual,
    schoolCapabilityGrants: jest.fn(
      async (_db: unknown, q: { capabilities: readonly string[] }) =>
        granted.flatMap((organizationId) =>
          q.capabilities.map((capability) => ({ organizationId, capability })),
        ),
    ),
  };
});

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe('a learner enrolled through the portal operations', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let school: SeededSchool;
  let other: SeededSchool;
  let userId = '';
  const learner = { linked: '', unlinked: '', otherSchool: '' };
  const membership = { linked: '', unlinked: '' };

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    const tenant = await seedTenant(prisma);
    school = await seedSchool(prisma, tenant);
    other = await seedSchool(prisma, tenant);
    userId = await seedUser(prisma, tenant);
    granted.push(school.schoolId);
    // The create operation refuses a year that has ended; keep this one open.
    await prisma.academic_years.update({
      where: { id: school.yearId },
      data: { end_date: day('2099-12-31') },
    });
    await prisma.$executeRaw(Prisma.sql`
      SELECT public.auth_mfa_elevate(${userId}::uuid, 'enrolled-here', 'factor-1')`);
    await publishPrerequisitePolicy();
    const linkedCohort = await seedCohort(prisma, school);
    const unlinkedCohort = await seedCohort(prisma, school);
    await publishLink(prisma, school, linkedCohort);
    learner.linked = await seedStudent(prisma, school);
    learner.unlinked = await seedStudent(prisma, school);
    learner.otherSchool = await seedStudent(prisma, other);
    membership.linked = await enrol(learner.linked, linkedCohort);
    membership.unlinked = await enrol(learner.unlinked, unlinkedCohort);

    const module = await Test.createTestingModule({
      controllers: [EnrolmentExitController],
      providers: [
        EnrolmentExitService,
        AuditService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
          req.user = {
            sub: userId,
            tenant_id: school.tenantId,
            email: 'enrolled-here@example.test',
          };
          return true;
        },
      })
      .overrideGuard(EnrolmentExitReadGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  }, 600_000);

  afterAll(async () => {
    await app.close();
    await db.stop();
  });

  async function publishPrerequisitePolicy() {
    const draft = await prisma.enrolment_prerequisite_policy_versions.create({
      data: {
        tenant_id: school.tenantId,
        organization_id: school.schoolId,
        version_no: 1,
        status: 'draft',
        configuration: { prerequisite_kinds: ['ACCEPTED_OFFER'] },
      },
      select: { id: true },
    });
    await prisma.$executeRaw(Prisma.sql`
      SELECT public.enrolment_prerequisite_policy_publish(
        ${school.tenantId}::uuid, ${school.schoolId}::uuid, ${draft.id}::uuid,
        ${randomUUID()}::uuid, ${randomUUID()}::uuid)`);
  }

  /** POST /enrolment-prerequisites then POST /enrolment-memberships, as the screen. */
  async function enrol(learnerId: string, cohortId: string) {
    const audit = new AuditService(prisma);
    const record = await new EnrolmentPrerequisiteService(
      prisma,
      audit,
    ).authorize(school.tenantId, userId, {
      organization_id: school.schoolId,
      learner_id: learnerId,
      prerequisite_kind: 'ACCEPTED_OFFER',
      intent_id: randomUUID(),
    });
    const created = await new EnrolmentCreateService(prisma).create(
      school.tenantId,
      userId,
      {
        organization_id: school.schoolId,
        learner_id: learnerId,
        cohort_version_id: cohortId,
        effective_from: '2026-01-05',
        prerequisite_record_id: record.id,
        intent_id: randomUUID(),
      },
      'enrolled-here',
    );
    return created.id;
  }

  const legacyRows = () =>
    prisma.student_enrollments.count({
      where: { tenant_id: school.tenantId },
    });

  it('writes a membership and no legacy enrolment row', async () => {
    await expect(
      prisma.enrolment_memberships.count({
        where: { tenant_id: school.tenantId },
      }),
    ).resolves.toBe(2);
    await expect(legacyRows()).resolves.toBe(0);
  });

  const roster = () =>
    loadConfiguredRoster(
      prisma,
      school.tenantId,
      school.schoolId,
      school.classId,
      day('2026-02-02'),
    );

  it('attendance: the linked learner is on the roster, the unlinked one is not', async () => {
    await expect(roster()).resolves.toEqual([learner.linked]);
  });

  it('grades: the linked learner is on the roster, the unlinked one is not', async () => {
    const actor: AcademicActor = {
      tenantId: school.tenantId,
      organizationId: school.schoolId,
      actorId: userId,
      roles: [],
      operation: ACADEMIC_PUBLICATION_OPERATIONS.GRADE_DRAFT_SAVE,
    };
    await expect(
      loadRosterLearnerIds(prisma, actor, {
        id: school.sectionId,
        classReferenceId: school.classId,
        subjectId: school.classId,
        maxValue: new Prisma.Decimal(10),
      }),
    ).resolves.toEqual([learner.linked]);
  });

  it('fee obligations: the linked learner is billed once, the unlinked one is a recorded refusal', async () => {
    const actor = {
      tenantId: school.tenantId,
      scope: { tenantWide: false, organizationIds: [school.schoolId] },
      actorId: userId,
    };
    const batch = await captureBatch(
      prisma,
      new FinanceObligationPayerSource(),
      actor,
      {
        fee_policy_version_id: await seedFeeVersion(prisma, school),
        intent_id: randomUUID(),
      },
    );
    await processPendingChunk(prisma, actor, batch);
    const items = await prisma.finance_obligation_batch_items.findMany({
      where: { batch_id: batch.id },
    });
    const outcomes = Object.fromEntries(
      items.map((i) => [i.student_id, [i.outcome, i.refusal_reason]]),
    );
    expect(outcomes).toEqual({
      [learner.linked]: ['issued', null],
      [learner.unlinked]: ['refused', 'stale_enrollment'],
    });
    const invoices = await prisma.invoices.findMany({
      where: { tenant_id: school.tenantId },
      select: { student_id: true },
    });
    expect(invoices).toEqual([{ student_id: learner.linked }]);
  });

  it('student list: both are listed, only the linked learner shows the class', async () => {
    const page = await listStudentsPage(
      prisma,
      school.tenantId,
      { limit: 100 },
      { organization_id: school.schoolId },
    );
    const classesOf = (id: string) => {
      const row = page.data.find((r) => r.id === id);
      return row && 'student_enrollments' in row
        ? row.student_enrollments
        : undefined;
    };
    expect(classesOf(learner.linked)).toMatchObject([
      { id: membership.linked, class_sections: { id: school.sectionId } },
    ]);
    expect(classesOf(learner.unlinked)).toEqual([]);
    const inClass = await listStudentsPage(
      prisma,
      school.tenantId,
      { limit: 100, classId: school.classId },
      { organization_id: school.schoolId },
    );
    expect(inClass.data.map((r) => r.id)).toEqual([learner.linked]);
  });

  it('student list: naming one school leaves out the other school of the same tenant', async () => {
    const reader = {
      userId,
      authorizedRoleRows: [school, other].map((s) => ({
        role: 'admin',
        organization_id: s.schoolId,
      })),
    };
    const scope = await studentListScopeWhere(prisma, school.tenantId, reader);
    const ids = async (where: Prisma.studentsWhereInput) =>
      (
        await listStudentsPage(prisma, school.tenantId, { limit: 100 }, where)
      ).data
        .map((r) => r.id)
        .sort();
    await expect(ids(scope)).resolves.toEqual(
      [learner.linked, learner.unlinked, learner.otherSchool].sort(),
    );
    await expect(
      ids(narrowToNamedSchool(reader, scope, school.schoolId)),
    ).resolves.toEqual([learner.linked, learner.unlinked].sort());
  });

  const withdraw = (id: string) =>
    request(app.getHttpServer()).post(`/enrollments/${id}/withdraw`).send({
      effective_at: '2026-03-02T09:00:00.000Z',
      reason_code: 'VOLUNTARY',
      intent_id: randomUUID(),
    });

  it('withdrawal: either membership is withdrawn by its id, and leaves the roster', async () => {
    for (const id of [membership.linked, membership.unlinked]) {
      const response = await withdraw(id);
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ enrolment_id: id });
    }
    await expect(
      prisma.enrolment_membership_ends.count({
        where: { tenant_id: school.tenantId },
      }),
    ).resolves.toBe(2);
    await expect(
      loadConfiguredRoster(
        prisma,
        school.tenantId,
        school.schoolId,
        school.classId,
        day('2026-03-03'),
      ),
    ).resolves.toEqual([]);
    await expect(legacyRows()).resolves.toBe(0);
  });
});
