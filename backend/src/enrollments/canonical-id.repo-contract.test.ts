/**
 * Feature 96 FR-020: an id is one id in any letter case. Every case goes over
 * HTTP through the real controllers, pipe and write-scope guard on the whole
 * migration chain. PostgreSQL returns ids in lower case; a request may send
 * them in upper or mixed case. Authentication and role are fixtures.
 */
import { randomUUID } from 'node:crypto';
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import request from 'supertest';
import { validateStudentEnrollmentsForClass } from '../attendance/attendance-entries-enrollment.helper';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import {
  publishLink,
  seedCohort,
  seedLegacy,
  seedMembership,
  seedSchool,
  seedStudent,
  seedTenant,
  seedUser,
  startChainDb,
} from '../enrolment-read/enrolment-read-db.spec-helper';
import { BlockUserDto } from '../communication/dto/user-block.dto';
import { ExecuteRetentionPlanDto } from '../disciplinary/dto/conduct-retention.dto';
import { FinanceAdjustmentsCreateReferralDto } from '../finance-adjustments/dto/finance-adjustments-referral.dto';
import { CompleteWorkOrderDto } from '../maintenance/dto/maintenance-completion.dto';
import {
  TertiaryDeferralDecisionDto,
  TertiaryProgressionDecisionDto,
} from '../tertiary/dto/tertiary-progression.dto';
import { PrismaService } from '../prisma/prisma.service';
import { EnrolmentBatchController } from './enrolment-batch/enrolment-batch.controller';
import { EnrolmentBatchService } from './enrolment-batch/enrolment-batch.service';
import { EnrollmentsBulkController } from './enrollments-bulk.controller';
import { EnrollmentsBulkService } from './enrollments-bulk.service';
import { EnrollmentsListsService } from './enrollments-lists.service';
import { EnrollmentsMutationsController } from './enrollments-mutations.controller';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { EnrollmentsPromotionsService } from './enrollments-promotions.service';
import { EnrollmentsQueryService } from './enrollments-query.service';
import { EnrollmentsService } from './enrollments.service';

const upper = (id: string) => id.toUpperCase();
/** Every second letter upper case. */
const mixed = (id: string) =>
  [...id].map((c, i) => (i % 2 ? c.toUpperCase() : c)).join('');

describe('BP-ENROLMENT-CREATE-001 FR-020 one id in any letter case', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let session: NonNullable<AuthenticatedRequest['user']>;

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    const module = await Test.createTestingModule({
      controllers: [
        EnrolmentBatchController,
        EnrollmentsBulkController,
        EnrollmentsMutationsController,
      ],
      providers: [
        EnrolmentBatchService,
        EnrollmentsService,
        EnrollmentsQueryService,
        EnrollmentsListsService,
        EnrollmentsMutationsService,
        EnrollmentsBulkService,
        EnrollmentsPromotionsService,
        AuditService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context
            .switchToHttp()
            .getRequest<AuthenticatedRequest & Record<string, unknown>>();
          req.user = session;
          req.organizationScope = { tenantWide: true, organizationIds: [] };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  }, 600_000);

  afterAll(async () => {
    await app?.close();
    await db?.stop();
  });

  async function world() {
    const tenant = await seedTenant(prisma);
    const s = await seedSchool(prisma, tenant);
    await prisma.class_sections.update({
      where: { id: s.sectionId },
      data: { grade_level_id: s.gradeLevelId, academic_year_id: s.yearId },
    });
    const cohort = await seedCohort(prisma, s);
    await publishLink(prisma, s, cohort);
    const actorId = await seedUser(prisma, tenant);
    session = {
      sub: actorId,
      tenant_id: tenant,
      email: 'admin@example.test',
    };
    return { s, cohort, actorId };
  }
  type World = Awaited<ReturnType<typeof world>>;

  async function free(w: World) {
    const id = await seedStudent(prisma, w.s);
    await prisma.students.update({
      where: { id },
      data: { current_status: 'active' },
    });
    return id;
  }
  async function placed(w: World) {
    const learner = await free(w);
    await seedMembership(prisma, w.s, learner, w.cohort);
    return learner;
  }
  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(path).send(body);
  const bodyFor = (w: World, learner: string, spell = (id: string) => id) => ({
    student_id: spell(learner),
    class_section_id: spell(w.s.sectionId),
    grade_level_id: spell(w.s.gradeLevelId),
    academic_year_id: spell(w.s.yearId),
  });
  const bulkStudents = (
    w: World,
    studentIds: string[],
    spell = (id: string) => id,
  ) =>
    post('/enrollments/bulk-students', {
      studentIds,
      classSectionId: spell(w.s.sectionId),
      gradeLevelId: spell(w.s.gradeLevelId),
      academicYearId: spell(w.s.yearId),
    });
  const stored = (learner: string) =>
    prisma.student_enrollments.count({ where: { student_id: learner } });
  const seats = (w: World, capacity: number) =>
    prisma.class_sections.update({
      where: { id: w.s.sectionId },
      data: { capacity },
    });

  it('BP-ENROLMENT-CREATE-001 FR-020: an upper-case or mixed-case id does not pass the held refusal on any route', async () => {
    const w = await world();
    for (const spell of [upper, mixed]) {
      const learner = await placed(w);
      const single = await post('/enrollments', bodyFor(w, learner, spell));
      expect(single.status).toBe(409);
      const rows = await post('/enrollments/bulk', {
        enrollments: [bodyFor(w, learner, spell)],
      });
      expect(rows.body).toEqual({ count: 0, skipped: 1 });
      const many = await bulkStudents(w, [spell(learner)], spell);
      expect(many.status).toBe(201);
      await expect(stored(learner)).resolves.toBe(0);
    }
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: one transfer sent twice in two spellings makes one target row', async () => {
    const w = await world();
    const learner = await free(w);
    const row = await seedLegacy(prisma, w.s, learner);
    const west = await prisma.class_sections.create({
      data: {
        tenant_id: w.s.tenantId,
        class_id: w.s.classId,
        name: 'West',
        grade_level_id: w.s.gradeLevelId,
        academic_year_id: w.s.yearId,
      },
      select: { id: true },
    });
    const first = await post(`/enrollments/${upper(row)}/transfer`, {
      newClassSectionId: upper(west.id),
    });
    expect(first.status).toBe(201);
    const again = await post(`/enrollments/${mixed(row)}/transfer`, {
      newClassSectionId: mixed(west.id),
    });
    expect(again.status).toBe(201);
    expect(again.body.id).toBe(first.body.id);
    await expect(stored(learner)).resolves.toBe(2);
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: an upper-case section id does not hide the placed members from capacity', async () => {
    const w = await world();
    await placed(w);
    await seats(w, 1);
    const late = await free(w);
    const single = await post('/enrollments', bodyFor(w, late, upper));
    expect(single.status).toBe(400);
    const many = await bulkStudents(w, [upper(late)], upper);
    expect(many.status).toBe(400);
    await expect(stored(late)).resolves.toBe(0);
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: one learner in three spellings in one bulk request is one enrolment and one seat', async () => {
    const w = await world();
    await seats(w, 1);
    const learner = await free(w);
    const rows = await post('/enrollments/bulk', {
      enrollments: [
        bodyFor(w, learner),
        bodyFor(w, learner, upper),
        bodyFor(w, learner, mixed),
      ],
    });
    expect(rows.status).toBe(201);
    expect(rows.body.count).toBe(1);
    await expect(stored(learner)).resolves.toBe(1);

    const other = await world();
    await seats(other, 1);
    const one = await free(other);
    const many = await bulkStudents(other, [one, upper(one), mixed(one)]);
    expect(many.status).toBe(201);
    expect(many.body.failed).toEqual([]);
    await expect(stored(one)).resolves.toBe(1);
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: the same learner sent again in upper case makes no second enrolment', async () => {
    const w = await world();
    const learner = await free(w);
    const first = await post('/enrollments', bodyFor(w, learner));
    expect(first.status).toBe(201);
    const again = await post('/enrollments', bodyFor(w, learner, upper));
    expect(again.status).toBe(201);
    expect(again.body.id).toBe(first.body.id);
    const rows = await post('/enrollments/bulk', {
      enrollments: [bodyFor(w, learner, mixed)],
    });
    expect(rows.body).toEqual({ count: 0, skipped: 1 });
    await expect(stored(learner)).resolves.toBe(1);
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: the enrolment batch sees one learner twice in two spellings as a duplicate', async () => {
    const w = await world();
    await prisma.access_grants.create({
      data: {
        tenant_id: w.s.tenantId,
        scope_kind: 'SCHOOL',
        organization_id: w.s.schoolId,
        principal_id: w.actorId,
        operations: ['BP-ENROLMENT-BATCH-001'],
        role: 'school_administrator',
        status: 'ACTIVE',
        effective_from: new Date(Date.now() - 86_400_000),
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: `${w.actorId}${w.s.schoolId}`.replace(/-/g, ''),
      },
    });
    const learner = await free(w);
    const { admission_number } = await prisma.students.findFirstOrThrow({
      where: { id: learner },
      select: { admission_number: true },
    });
    const intent_id = randomUUID();
    const response = await post('/enrolment-batches', {
      organization_id: w.s.schoolId,
      cohort_version_id: w.cohort,
      effective_from: '2026-01-05',
      intent_id,
      items: [admission_number, `${admission_number}-other`].map(
        (learner_number, index) => ({
          item_id: randomUUID(),
          learner_id: index ? upper(learner) : learner,
          learner_number,
          prerequisite_record_id: randomUUID(),
        }),
      ),
    });
    expect(response.status).toBe(201);
    const items = await prisma.learner_batch_items.findMany({
      where: { tenant_id: w.s.tenantId },
      orderBy: { item_index: 'asc' },
      select: { outcome: true },
    });
    expect(items[1].outcome).toBe('skipped_duplicate');
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: a placed learner is found for attendance when an id is sent in upper case', async () => {
    const w = await world();
    const learner = await placed(w);
    const mark = (learnerId: string, classId: string) =>
      validateStudentEnrollmentsForClass(
        prisma,
        [learnerId],
        classId,
        w.s.tenantId,
        new Date('2026-04-01T00:00:00Z'),
      );
    for (const spell of [upper, mixed]) {
      await expect(mark(learner, spell(w.s.classId))).resolves.toBeUndefined();
      await expect(mark(spell(learner), w.s.classId)).resolves.toBeUndefined();
    }
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: an id that a self-refusal compares is made canonical at entry', () => {
    const id = randomUUID();
    const compared: [new () => object, string][] = [
      [BlockUserDto, 'blockee_id'],
      [ExecuteRetentionPlanDto, 'reviewed_by'],
      [FinanceAdjustmentsCreateReferralDto, 'recipient_id'],
      [CompleteWorkOrderDto, 'performerRef'],
      [TertiaryDeferralDecisionDto, 'learner_user_id'],
      [TertiaryProgressionDecisionDto, 'learner_user_id'],
    ];
    for (const [dto, field] of compared) {
      expect(plainToInstance(dto, { [field]: upper(id) })).toMatchObject({
        [field]: id,
      });
    }
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: a malformed id is refused at the DTO', async () => {
    const w = await world();
    const learner = await free(w);
    const single = await post('/enrollments', {
      ...bodyFor(w, learner),
      student_id: `${learner}x`,
    });
    expect(single.status).toBe(400);
    const many = await bulkStudents(w, ['not-an-id']);
    expect(many.status).toBe(400);
    await expect(stored(learner)).resolves.toBe(0);
  });
});
