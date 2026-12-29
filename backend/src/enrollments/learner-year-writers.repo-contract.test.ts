/**
 * Feature 96 FR-023: one open membership per learner and year, and every legacy
 * writer decides from reads made inside its own transaction. Whole migration
 * chain. The base client handed to each writer is BLIND to memberships outside
 * a transaction, so a writer whose decision read moved outside would accept a
 * held learner and fail its case here.
 *
 * The learner batch committer, promotion guards and batch withdrawal helper take
 * only a transaction client, so they have no other client to read with.
 */
import { randomUUID } from 'node:crypto';
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { activeCohortMembers } from '../academic-versions/academic-cohort-version.helper';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { EnrolmentCreateController } from '../enrolment-create/enrolment-create.controller';
import { EnrolmentCreateService } from '../enrolment-create/enrolment-create.service';
import { EnrolmentPolicyController } from '../enrolment-create/enrolment-policy.controller';
import { EnrolmentPolicyService } from '../enrolment-create/enrolment-policy.service';
import { EnrolmentPrerequisiteController } from '../enrolment-create/enrolment-prerequisite.controller';
import { EnrolmentPrerequisiteService } from '../enrolment-create/enrolment-prerequisite.service';
import {
  seedCohort,
  seedLegacy,
  seedMembership,
  seedSchool,
  seedStudent,
  seedTenant,
  seedUser,
  startChainDb,
} from '../enrolment-read/enrolment-read-db.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { StudentsEnrollOpsService } from '../students/students-enroll-ops.service';
import { bulkEnrollRows } from './enrollment-bulk-enroll.helper';
import { insertEnrollmentWithCapacity } from './enrollment-capacity-guard';
import { EnrolmentBatchController } from './enrolment-batch/enrolment-batch.controller';
import { EnrolmentBatchService } from './enrolment-batch/enrolment-batch.service';
import { EnrollmentsBulkService } from './enrollments-bulk.service';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { EnrollmentsPromotionsService } from './enrollments-promotions.service';
import { EnrollmentsQueryService } from './enrollments-query.service';

/** The real client, except that no membership is visible outside a transaction. */
function blindOutsideTransactions(real: PrismaService): PrismaService {
  const nothing = {
    findMany: () => Promise.resolve([]),
    findFirst: () => Promise.resolve(null),
    findUnique: () => Promise.resolve(null),
  };
  return new Proxy(real, {
    get(target, key) {
      if (
        key === 'enrolment_memberships' ||
        key === 'enrolment_membership_ends'
      )
        return nothing;
      const value: unknown = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

describe('BP-ENROLMENT-CREATE-001 one enrolment per learner-year', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let blind: PrismaService;
  let audit: AuditService;

  let app: INestApplication;
  let session: NonNullable<AuthenticatedRequest['user']>;

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    blind = blindOutsideTransactions(prisma);
    audit = new AuditService(prisma);
    const module = await Test.createTestingModule({
      controllers: [
        EnrolmentBatchController,
        EnrolmentCreateController,
        EnrolmentPolicyController,
        EnrolmentPrerequisiteController,
      ],
      providers: [
        EnrolmentBatchService,
        EnrolmentCreateService,
        EnrolmentPolicyService,
        EnrolmentPrerequisiteService,
        AuditService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<AuthenticatedRequest>().user =
            session;
          return true;
        },
      })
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
    const west = await prisma.class_sections.create({
      data: {
        tenant_id: tenant,
        class_id: s.classId,
        name: 'West',
        grade_level_id: s.gradeLevelId,
        academic_year_id: s.yearId,
      },
      select: { id: true },
    });
    // The seeded year has fixed dates; placing needs one that has not ended.
    await prisma.academic_years.update({
      where: { id: s.yearId },
      data: { end_date: new Date(Date.now() + 365 * 86_400_000) },
    });
    const cohort = await seedCohort(prisma, s);
    const actorId = await seedUser(prisma, tenant);
    return { s, cohort, actorId, west: west.id };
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
  /** Placed by membership, with the old row the school still has. */
  async function held(w: World) {
    const learner = await free(w);
    const row = await seedLegacy(prisma, w.s, learner);
    await seedMembership(prisma, w.s, learner, w.cohort);
    return { learner, row };
  }
  const rowFor = (w: World, learner: string) => ({
    student_id: learner,
    class_section_id: w.s.sectionId,
    grade_level_id: w.s.gradeLevelId,
    academic_year_id: w.s.yearId,
    tenant_id: w.s.tenantId,
  });
  const stored = (learner: string) =>
    prisma.student_enrollments.count({ where: { student_id: learner } });
  const statusOf = async (id: string) =>
    (
      await prisma.student_enrollments.findFirstOrThrow({
        where: { id },
        select: { status: true },
      })
    ).status;

  const mutations = () =>
    new EnrollmentsMutationsService(
      blind,
      audit,
      new EnrollmentsQueryService(blind),
    );

  it('BP-ENROLMENT-CREATE-001 FR-023: single create of an old row refuses a held learner from the transaction, not before it', async () => {
    const w = await world();
    const learner = await free(w);
    await seedMembership(prisma, w.s, learner, w.cohort);
    await expect(
      insertEnrollmentWithCapacity(blind, rowFor(w, learner), audit, w.actorId),
    ).rejects.toMatchObject({ status: 409 });
    await expect(stored(learner)).resolves.toBe(0);
  });

  it('BP-ENROLMENT-CREATE-001 FR-023: bulk enrolment by rows decides inside its transaction', async () => {
    const w = await world();
    const learner = await free(w);
    await seedMembership(prisma, w.s, learner, w.cohort);
    await expect(bulkEnrollRows(blind, [rowFor(w, learner)])).resolves.toEqual({
      count: 0,
      skipped: 1,
    });
  });

  it('BP-ENROLMENT-CREATE-001 FR-023: bulk enrolment by learners decides inside its transaction', async () => {
    const w = await world();
    const learner = await free(w);
    await seedMembership(prisma, w.s, learner, w.cohort);
    await new EnrollmentsBulkService(blind, audit).bulkEnrollStudents(
      [learner],
      w.s.sectionId,
      w.s.gradeLevelId,
      w.s.yearId,
      w.s.tenantId,
    );
    await expect(stored(learner)).resolves.toBe(0);
  });

  it('BP-PROGRESSION-WITHDRAW-001 FR-023: withdraw, complete and batch withdrawal decide inside their transactions', async () => {
    const w = await world();
    const one = await held(w);
    await expect(
      mutations().withdraw(w.s.tenantId, one.row, 'left', w.actorId),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      mutations().complete(w.s.tenantId, one.row, w.actorId),
    ).rejects.toMatchObject({ status: 409 });
    await new EnrollmentsBulkService(blind, audit).batchWithdraw(
      w.s.tenantId,
      [one.row],
      'left',
      w.actorId,
    );
    await expect(statusOf(one.row)).resolves.toBe('enrolled');
  });

  it('BP-PROGRESSION-WITHDRAW-001 FR-023: transfer decides inside its transaction', async () => {
    const w = await world();
    const one = await held(w);
    await expect(
      mutations().transfer(
        w.s.tenantId,
        one.row,
        w.west,
        w.s.gradeLevelId,
        w.actorId,
      ),
    ).rejects.toMatchObject({ status: 409 });
    await expect(statusOf(one.row)).resolves.toBe('enrolled');
    await expect(stored(one.learner)).resolves.toBe(1);
  });

  it('BP-PROGRESSION-WITHDRAW-001 FR-021: the old row of a held year is not deleted', async () => {
    const w = await world();
    const one = await held(w);
    await expect(
      mutations().delete(w.s.tenantId, one.row, w.actorId),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      prisma.student_enrollments.count({
        where: { id: one.row, deleted_at: null },
      }),
    ).resolves.toBe(1);
  });

  it('BP-PROGRESSION-WITHDRAW-001 FR-023: both promotion writers decide inside their transactions', async () => {
    const w = await world();
    // Promotion needs the school's published prerequisite policy.
    await granted(w);
    const one = await held(w);
    const promotions = new EnrollmentsPromotionsService(blind, audit);
    await expect(
      promotions.promote(
        w.s.tenantId,
        w.s.sectionId,
        w.west,
        w.s.gradeLevelId,
        w.s.yearId,
        w.actorId,
      ),
    ).resolves.toMatchObject({ promoted: 0 });
    await promotions.batchPromote(
      w.s.tenantId,
      [one.row],
      w.west,
      w.s.gradeLevelId,
      w.s.yearId,
      w.actorId,
      w.s.yearId,
    );
    await expect(statusOf(one.row)).resolves.toBe('enrolled');
    await expect(stored(one.learner)).resolves.toBe(1);
  });

  it('BP-PROGRESSION-WITHDRAW-001 FR-023: class assignment decides inside its transaction', async () => {
    const w = await world();
    const learner = await free(w);
    await seedMembership(prisma, w.s, learner, w.cohort);
    await prisma.profiles.upsert({
      where: { id: w.actorId },
      create: {
        id: w.actorId,
        tenant_id: w.s.tenantId,
        email: `${w.actorId}@example.test`,
      },
      update: { tenant_id: w.s.tenantId },
    });
    const profileId = await seedUser(prisma, w.s.tenantId);
    await prisma.profiles.upsert({
      where: { id: profileId },
      create: {
        id: profileId,
        tenant_id: w.s.tenantId,
        email: `${profileId}@example.test`,
      },
      update: { tenant_id: w.s.tenantId },
    });
    await prisma.students.update({
      where: { id: learner },
      data: { profile_id: profileId },
    });
    const assignments = new StudentsEnrollOpsService(blind, {} as never);
    await expect(
      assignments.assignToClass(profileId, w.s.classId, w.actorId, {
        tenantWide: true,
        organizationIds: [],
      }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(stored(learner)).resolves.toBe(0);
  });

  /** The real routes, the real capability guard; authentication is a fixture. */
  const signedIn = (w: World) => {
    session = {
      sub: w.actorId,
      tenant_id: w.s.tenantId,
      email: 'admin@example.test',
    };
  };
  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(path).send(body);

  async function granted(w: World) {
    await prisma.access_grants.create({
      data: {
        tenant_id: w.s.tenantId,
        scope_kind: 'SCHOOL',
        organization_id: w.s.schoolId,
        principal_id: w.actorId,
        operations: ['BP-ENROLMENT-CREATE-001', 'BP-ENROLMENT-BATCH-001'],
        role: 'school_administrator',
        status: 'ACTIVE',
        effective_from: new Date(Date.now() - 86_400_000),
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: `${w.actorId}${w.s.schoolId}`.replace(/-/g, ''),
      },
    });
    signedIn(w);
    const draft = await post('/enrolment-prerequisite-policies', {
      organization_id: w.s.schoolId,
      prerequisite_kinds: ['EXISTING_LEARNER'],
      intent_id: randomUUID(),
    });
    expect(draft.status).toBe(201);
    const published = await post(
      `/enrolment-prerequisite-policies/${draft.body.id}/publish`,
      { organization_id: w.s.schoolId, intent_id: randomUUID() },
    );
    expect(published.body.status).toBe('published');
  }
  async function authorized(w: World, learner: string): Promise<string> {
    const record = await post('/enrolment-prerequisites', {
      organization_id: w.s.schoolId,
      learner_id: learner,
      prerequisite_kind: 'EXISTING_LEARNER',
      intent_id: randomUUID(),
    });
    expect(record.status).toBe(201);
    return record.body.id;
  }
  const place = async (w: World, learner: string, cohortId: string) =>
    post('/enrolment-memberships', {
      organization_id: w.s.schoolId,
      learner_id: learner,
      cohort_version_id: cohortId,
      effective_from: '2026-01-05',
      prerequisite_record_id: await authorized(w, learner),
      intent_id: randomUUID(),
    });
  const memberships = (learner: string) =>
    prisma.enrolment_memberships.count({ where: { learner_id: learner } });

  it('BP-ENROLMENT-CREATE-001 FR-023: the single route refuses a second cohort of the year; an old row and an ended membership are not in the way', async () => {
    const w = await world();
    await granted(w);
    const second = await seedCohort(prisma, w.s);
    const learner = await free(w);
    await seedLegacy(prisma, w.s, learner);
    expect((await place(w, learner, w.cohort)).status).toBe(201);

    const refused = await place(w, learner, second);
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('ENROLMENT_DUPLICATE_ACTIVE');
    await expect(memberships(learner)).resolves.toBe(1);

    const first = await prisma.enrolment_memberships.findFirstOrThrow({
      where: { learner_id: learner },
      select: { id: true },
    });
    await prisma.enrolment_membership_ends.create({
      data: {
        tenant_id: w.s.tenantId,
        organization_id: w.s.schoolId,
        membership_id: first.id,
        ended_on: new Date('2026-03-02T00:00:00Z'),
        effective_at: new Date('2026-03-02T09:00:00Z'),
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
        request_digest: 'b'.repeat(64),
        actor_id: randomUUID(),
      },
    });
    expect((await place(w, learner, second)).status).toBe(201);
  });

  it('BP-ENROLMENT-CREATE-001 FR-023: a batch item with its own prerequisite record is refused a second cohort of the year', async () => {
    const w = await world();
    await granted(w);
    const second = await seedCohort(prisma, w.s);
    const learner = await free(w);
    expect((await place(w, learner, w.cohort)).status).toBe(201);
    const { admission_number } = await prisma.students.findFirstOrThrow({
      where: { id: learner },
      select: { admission_number: true },
    });
    const intent_id = randomUUID();
    const batch = await post('/enrolment-batches', {
      organization_id: w.s.schoolId,
      cohort_version_id: second,
      effective_from: '2026-01-05',
      intent_id,
      items: [
        {
          item_id: randomUUID(),
          learner_id: learner,
          learner_number: admission_number,
          prerequisite_record_id: await authorized(w, learner),
        },
      ],
    });
    expect(batch.status).toBe(201);
    const stored = await prisma.learner_batches.findFirstOrThrow({
      where: { tenant_id: w.s.tenantId, intent_id },
      select: { id: true },
    });
    await post(`/enrolment-batches/${stored.id}/commit`, { intent_id });
    const item = await prisma.learner_batch_items.findFirstOrThrow({
      where: { batch_id: stored.id },
      select: { outcome: true, error_code: true },
    });
    expect(item.outcome).not.toBe('committed');
    expect(item.error_code).toContain('DUPLICATE');
    await expect(memberships(learner)).resolves.toBe(1);
  });

  it('BP-ENROLMENT-CREATE-001 FR-024: a withdrawn learner is placed again into the same cohort, and the ended membership is kept', async () => {
    const w = await world();
    await granted(w);
    const learner = await free(w);
    expect((await place(w, learner, w.cohort)).status).toBe(201);
    const first = await prisma.enrolment_memberships.findFirstOrThrow({
      where: { learner_id: learner },
    });
    await prisma.enrolment_membership_ends.create({
      data: {
        tenant_id: w.s.tenantId,
        organization_id: w.s.schoolId,
        membership_id: first.id,
        ended_on: new Date('2026-03-02T00:00:00Z'),
        effective_at: new Date('2026-03-02T09:00:00Z'),
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
        request_digest: 'b'.repeat(64),
        actor_id: randomUUID(),
      },
    });

    const again = await place(w, learner, w.cohort);
    expect(again.status).toBe(201);
    await expect(
      prisma.enrolment_memberships.findUniqueOrThrow({
        where: { id: first.id },
      }),
    ).resolves.toEqual(first);
    const open = await place(w, learner, w.cohort);
    expect(open.body.code).toBe('ENROLMENT_DUPLICATE_ACTIVE');
    await expect(memberships(learner)).resolves.toBe(2);
  });

  /** Appends the end fact of the learner's membership (FR-014). */
  async function endOf(w: World, learner: string) {
    const { id } = await prisma.enrolment_memberships.findFirstOrThrow({
      where: { learner_id: learner },
      select: { id: true },
    });
    await prisma.enrolment_membership_ends.create({
      data: {
        tenant_id: w.s.tenantId,
        organization_id: w.s.schoolId,
        membership_id: id,
        ended_on: new Date('2026-03-02T00:00:00Z'),
        effective_at: new Date('2026-03-02T09:00:00Z'),
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
        request_digest: 'b'.repeat(64),
        actor_id: randomUUID(),
      },
    });
  }
  const oneSeatCohort = async (w: World) =>
    await prisma.academic_cohort_versions.create({
      data: {
        tenant_id: w.s.tenantId,
        organization_id: w.s.schoolId,
        cohort_key: randomUUID(),
        version_no: 1,
        calendar_version_id: w.s.calendarId,
        name: 'One seat',
        level_code: 'G4',
        capacity: 1,
        status: 'published',
        published_by: randomUUID(),
      },
      select: { id: true, cohort_key: true },
    });

  it('BP-ENROLMENT-CREATE-001 FR-024: an ended membership holds no seat; a cohort full of active learners still refuses', async () => {
    const w = await world();
    await granted(w);
    const cohort = await oneSeatCohort(w);
    const first = await free(w);
    const second = await free(w);
    expect((await place(w, first, cohort.id)).status).toBe(201);

    const full = await place(w, second, cohort.id);
    expect(full.body.code).toBe('ENROLMENT_COHORT_FULL');

    await endOf(w, first);
    await expect(
      activeCohortMembers(
        prisma,
        w.s.tenantId,
        w.s.schoolId,
        cohort.cohort_key,
      ),
    ).resolves.toBe(0);
    expect((await place(w, second, cohort.id)).status).toBe(201);
    expect((await place(w, first, cohort.id)).body.code).toBe(
      'ENROLMENT_COHORT_FULL',
    );
  });

  it('BP-ENROLMENT-CREATE-001 FR-024: the database itself keeps one membership without an end fact per learner and cohort', async () => {
    const w = await world();
    const learner = await free(w);
    await seedMembership(prisma, w.s, learner, w.cohort);
    await expect(
      seedMembership(prisma, w.s, learner, w.cohort),
    ).rejects.toMatchObject({ code: 'P2002' });
    await endOf(w, learner);
    await expect(
      seedMembership(prisma, w.s, learner, w.cohort),
    ).resolves.toEqual(expect.any(String));
    await expect(memberships(learner)).resolves.toBe(2);
  });

  it('BP-ENROLMENT-CREATE-001 FR-024: the database guard takes the learner-year lock of FR-023, no other', async () => {
    const w = await world();
    const learner = await free(w);
    const key = `enrolment-learner-year:${w.s.tenantId}:${learner}:${w.s.yearId}`;
    const held = await prisma.$transaction(async (tx) => {
      await seedMembership(tx as PrismaService, w.s, learner, w.cohort);
      return tx.$queryRaw<{ n: number }[]>`
        SELECT count(*)::integer AS n FROM pg_locks
         WHERE locktype = 'advisory' AND objsubid = 1
           AND ((classid::bigint << 32) | objid::bigint) =
               hashtextextended(${key}, 0)`;
    });
    expect(held[0].n).toBe(1);
  });
});

