/**
 * Feature 96 FR-020/FR-021: a learner the membership store holds is never
 * enrolled a second time through the stored legacy table, and capacity counts
 * the placed members. Whole migration chain; the roster batch route runs over
 * HTTP through the real capability guard with access_grants rows.
 * Authentication is a fixture guard.
 *
 * The roster batch route is learner-only and writes no enrolment. Its
 * stored-enrolment committer is reached by no route today, so it is driven
 * directly, on batch rows the route itself wrote.
 */
import { randomUUID } from 'node:crypto';
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { EnrolmentPolicyController } from '../enrolment-create/enrolment-policy.controller';
import { EnrolmentPolicyService } from '../enrolment-create/enrolment-policy.service';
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
  type SeededSchool,
} from '../enrolment-read/enrolment-read-db.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { StudentsEnrollOpsService } from '../students/students-enroll-ops.service';
import { StudentsMutationsService } from '../students/students-mutations.service';
import { EnrollmentsBulkService } from './enrollments-bulk.service';
import {
  currentEnrolmentOfLearner,
  learnersHeldByMembership,
} from '../enrolment-read/current-enrolments.helper';
import { rosterCounts } from '../enrolment-read/membership-roster.helper';
import {
  alreadyActiveResults,
  findActiveYearEnrollment,
  listStudentsActiveInYear,
  partitionAlreadyActiveInYear,
} from './enrollment-active-year-guard';
import { batchWithdrawActiveEnrollments } from './enrollment-batch-withdraw.helper';
import { bulkEnrollRows } from './enrollment-bulk-enroll.helper';
import { insertEnrollmentWithCapacity } from './enrollment-capacity-guard';
import { applyActiveTransition } from './enrollment-status-guard';
import { commitLearnerBatchItem } from './learner-batch/learner-batch-item-commit.helper';
import { LearnerBatchController } from './learner-batch/learner-batch.controller';
import { LearnerBatchService } from './learner-batch/learner-batch.service';

const EXISTS = 'ENROLMENT.BATCH.ENROLMENT_EXISTS';
const WITHDRAWN = 'ENROLMENT.BATCH.ENROLMENT_WITHDRAWN';
const FULL = 'ENROLMENT.BATCH.CAPACITY_CHANGED';

describe('BP-ENROLMENT-CREATE-001 no second enrolment', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let audit: AuditService;
  let bulk: EnrollmentsBulkService;
  let assignments: StudentsEnrollOpsService;
  let session: NonNullable<AuthenticatedRequest['user']>;

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    audit = new AuditService(prisma);
    const module = await Test.createTestingModule({
      controllers: [LearnerBatchController, EnrolmentPolicyController],
      providers: [
        LearnerBatchService,
        EnrolmentPolicyService,
        AuditService,
        EnrollmentsBulkService,
        StudentsEnrollOpsService,
        { provide: StudentsMutationsService, useValue: {} },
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
    bulk = module.get(EnrollmentsBulkService);
    assignments = module.get(StudentsEnrollOpsService);
    app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  }, 600_000);

  afterAll(async () => {
    await app?.close();
    await db?.stop();
  });

  /** A standalone school with a linked cohort and an administrator's grant. */
  async function world() {
    const tenant = await seedTenant(prisma);
    const s = await seedSchool(prisma, tenant);
    const cohort = await seedCohort(prisma, s);
    await publishLink(prisma, s, cohort);
    // The roster committer reads the grade and year from the section row.
    await prisma.class_sections.update({
      where: { id: s.sectionId },
      data: { grade_level_id: s.gradeLevelId, academic_year_id: s.yearId },
    });
    const actorId = await seedUser(prisma, tenant);
    await prisma.access_grants.create({
      data: {
        tenant_id: tenant,
        scope_kind: 'SCHOOL',
        organization_id: s.schoolId,
        principal_id: actorId,
        operations: ['BP-LEARNER-ONBOARD-BATCH-001'],
        role: 'school_administrator',
        status: 'ACTIVE',
        effective_from: new Date(Date.now() - 86_400_000),
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
      },
    });
    return { s, cohort, actorId };
  }
  type World = Awaited<ReturnType<typeof world>>;

  /** A learner whose record status permits enrolment. */
  async function free(w: World) {
    const id = await seedStudent(prisma, w.s);
    await prisma.students.update({
      where: { id },
      data: { current_status: 'active' },
    });
    return id;
  }

  /** Placed by membership only. */
  async function placed(w: World) {
    const learner = await free(w);
    const membership = await seedMembership(prisma, w.s, learner, w.cohort);
    return { learner, membership };
  }

  /** Withdrawn in the membership store; the old row still says enrolled. */
  async function withdrawn(w: World) {
    const { learner, membership } = await placed(w);
    const row = await seedLegacy(prisma, w.s, learner);
    await prisma.enrolment_membership_ends.create({
      data: {
        tenant_id: w.s.tenantId,
        organization_id: w.s.schoolId,
        membership_id: membership,
        ended_on: new Date('2026-03-02T00:00:00Z'),
        effective_at: new Date('2026-03-02T09:00:00Z'),
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
        request_digest: 'b'.repeat(64),
        actor_id: randomUUID(),
      },
    });
    return { learner, row };
  }

  const capacity = (s: SeededSchool, seats: number) =>
    prisma.class_sections.update({
      where: { id: s.sectionId },
      data: { capacity: seats },
    });
  const stored = (learner: string) =>
    prisma.student_enrollments.count({ where: { student_id: learner } });
  const rowFor = (s: SeededSchool, learner: string) => ({
    student_id: learner,
    class_section_id: s.sectionId,
    grade_level_id: s.gradeLevelId,
    academic_year_id: s.yearId,
    tenant_id: s.tenantId,
  });

  const signedIn = (w: World) => {
    session = {
      sub: w.actorId,
      tenant_id: w.s.tenantId,
      email: 'admin@example.test',
    };
  };
  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(path).send(body);

  /** Publish the school's prerequisite policy, which a commit requires. */
  async function publishPolicy(w: World) {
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

  /** A roster batch of these learners, validated over HTTP. */
  async function validated(w: World, learners: string[]) {
    signedIn(w);
    const rows = await prisma.students.findMany({
      where: { id: { in: learners } },
      select: { id: true, admission_number: true },
    });
    const numberOf = new Map(rows.map((r) => [r.id, r.admission_number]));
    const intent_id = randomUUID();
    const created = await post('/enrollments/batches', {
      intent_id,
      organization_id: w.s.schoolId,
      academic_year_id: w.s.yearId,
      items: learners.map((id) => ({
        learner_number: numberOf.get(id),
        first_name: 'Learner',
        last_name: 'Batch',
        grade_level_id: w.s.gradeLevelId,
        class_section_id: w.s.sectionId,
        status: 'enrolled',
      })),
    });
    expect(created.status).toBe(201);
    const batch = await prisma.learner_batches.findFirstOrThrow({
      where: { tenant_id: w.s.tenantId, intent_id },
      select: { id: true },
    });
    return {
      batchId: batch.id,
      intent_id,
      numbers: learners.map((id) => numberOf.get(id)),
    };
  }

  /** Run the stored-enrolment committer on each item; outcome per learner. */
  async function decide(w: World, learners: string[]) {
    const { batchId, numbers } = await validated(w, learners);
    const leaseOwner = randomUUID();
    await prisma.learner_batches.update({
      where: { id: batchId },
      data: {
        state: 'processing',
        pending_count: learners.length,
        committed_count: 0,
        rejected_count: 0,
        conflicted_count: 0,
        indeterminate_count: 0,
        skipped_duplicate_count: 0,
        lease_owner: leaseOwner,
        lease_expires_at: new Date(Date.now() + 600_000),
      },
    });
    await prisma.learner_batch_items.updateMany({
      where: { batch_id: batchId },
      // The learner-only validation settles an existing learner; the committer
      // takes pending items only.
      data: {
        class_section_id: w.s.sectionId,
        grade_level_id: w.s.gradeLevelId,
        outcome: 'pending',
        error_code: null,
      },
    });
    const pending = await prisma.learner_batch_items.findMany({
      where: { batch_id: batchId },
      select: { item_index: true },
      orderBy: { item_index: 'asc' },
    });
    for (const { item_index } of pending) {
      await prisma.$transaction((tx) =>
        commitLearnerBatchItem(
          tx,
          {
            tenantId: w.s.tenantId,
            organizationId: w.s.schoolId,
            academicYearId: w.s.yearId,
            batchId,
            leaseOwner,
            actorId: w.actorId,
            enrollmentDate: new Date(),
          },
          item_index,
        ),
      );
    }
    const items = await prisma.learner_batch_items.findMany({
      where: { batch_id: batchId },
      select: { learner_number: true, outcome: true, error_code: true },
    });
    return numbers.map((number) => {
      const item = items.find((i) => i.learner_number === number);
      return [item?.outcome, item?.error_code];
    });
  }

  it('BP-ENROLMENT-CREATE-001 FR-020: the roster batch route writes no stored enrolment for a placed learner', async () => {
    const w = await world();
    await publishPolicy(w);
    const p = await placed(w);
    const batch = await validated(w, [p.learner]);
    const committed = await post(`/enrollments/batches/${batch.batchId}/commit`, {
      intent_id: batch.intent_id,
    });
    expect(committed.status).toBe(200);
    await expect(stored(p.learner)).resolves.toBe(0);
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: the batch committer refuses a placed learner and a withdrawn one, and enrols a free one', async () => {
    const w = await world();
    const p = await placed(w);
    const gone = await withdrawn(w);
    const other = await free(w);
    await expect(
      decide(w, [p.learner, gone.learner, other]),
    ).resolves.toEqual([
      ['conflicted', EXISTS],
      ['conflicted', WITHDRAWN],
      ['committed', null],
    ]);
    await expect(stored(p.learner)).resolves.toBe(0);
    await expect(stored(gone.learner)).resolves.toBe(1);
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: the batch committer counts placed members and not the old row of a withdrawn learner', async () => {
    const full = await world();
    await placed(full);
    await capacity(full.s, 1);
    await expect(decide(full, [await free(full)])).resolves.toEqual([
      ['rejected', FULL],
    ]);

    const emptied = await world();
    await withdrawn(emptied);
    await capacity(emptied.s, 1);
    await expect(decide(emptied, [await free(emptied)])).resolves.toEqual([
      ['committed', null],
    ]);
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: single create refuses a held learner-year and counts placed members', async () => {
    const w = await world();
    const p = await placed(w);
    const gone = await withdrawn(w);
    for (const learner of [p.learner, gone.learner]) {
      await expect(
        insertEnrollmentWithCapacity(
          prisma,
          rowFor(w.s, learner),
          audit,
          w.actorId,
        ),
      ).rejects.toMatchObject({ status: 409 });
    }
    await expect(stored(p.learner)).resolves.toBe(0);
    await expect(
      findActiveYearEnrollment(prisma, w.s.tenantId, p.learner, w.s.yearId),
    ).rejects.toMatchObject({ status: 409 });

    await capacity(w.s, 1);
    const late = await free(w);
    await expect(
      insertEnrollmentWithCapacity(
        prisma,
        rowFor(w.s, late),
        audit,
        w.actorId,
      ),
    ).rejects.toMatchObject({ status: 400 });
    await expect(stored(late)).resolves.toBe(0);
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: bulk enrolment skips held learner-years and counts placed members', async () => {
    const w = await world();
    const p = await placed(w);
    const gone = await withdrawn(w);
    const other = await free(w);
    await expect(
      bulkEnrollRows(
        prisma,
        [p.learner, gone.learner, other].map((id) => rowFor(w.s, id)),
      ),
    ).resolves.toEqual({ count: 1, skipped: 2 });
    await expect(stored(p.learner)).resolves.toBe(0);

    await capacity(w.s, 2);
    await expect(
      bulkEnrollRows(prisma, [rowFor(w.s, await free(w))]),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: bulk enrolment by learners skips a held learner-year', async () => {
    const w = await world();
    const p = await placed(w);
    const other = await free(w);
    await bulk.bulkEnrollStudents(
      [p.learner, other],
      w.s.sectionId,
      w.s.gradeLevelId,
      w.s.yearId,
      w.s.tenantId,
    );
    await expect(stored(p.learner)).resolves.toBe(0);
    await expect(stored(other)).resolves.toBe(1);
  });

  it('BP-PROGRESSION-WITHDRAW-001 FR-021: class assignment refuses a held year and leaves its old row', async () => {
    const w = await world();
    const gone = await withdrawn(w);
    const profileId = randomUUID();
    await prisma.$executeRaw(
      Prisma.sql`INSERT INTO auth.users (id) VALUES (${profileId}::uuid)`,
    );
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
      where: { id: gone.learner },
      data: { profile_id: profileId },
    });
    await prisma.profiles.upsert({
      where: { id: w.actorId },
      create: {
        id: w.actorId,
        tenant_id: w.s.tenantId,
        email: `${w.actorId}@example.test`,
      },
      update: { tenant_id: w.s.tenantId },
    });
    await expect(
      assignments.assignToClass(profileId, w.s.classId, w.actorId, {
        tenantWide: true,
        organizationIds: [],
      }),
    ).rejects.toMatchObject({ status: 409 });
    await expect(
      prisma.student_enrollments.findFirstOrThrow({
        where: { id: gone.row },
        select: { status: true },
      }),
    ).resolves.toEqual({ status: 'enrolled' });
  });

  it('BP-PROGRESSION-WITHDRAW-001 FR-021: a promotion does not take the old row of a held source year', async () => {
    const w = await world();
    const gone = await withdrawn(w);
    const other = await free(w);
    const kept = await seedLegacy(prisma, w.s, other);
    const split = await partitionAlreadyActiveInYear(
      prisma,
      w.s.tenantId,
      { academicYearId: randomUUID(), toClassSectionId: randomUUID() },
      [
        { id: gone.row, student_id: gone.learner },
        { id: kept, student_id: other },
      ],
    );
    expect(split.blocked.map((c) => c.id)).toEqual([gone.row]);
    expect(alreadyActiveResults(split.blocked)).toEqual([
      {
        enrollmentId: gone.row,
        success: false,
        error: 'Student has a withdrawn enrollment for that academic year',
      },
    ]);
  });

  it('BP-PROGRESSION-WITHDRAW-001 FR-022: the old row of an unplaced member is neither completed nor transferred', async () => {
    const w = await world();
    const unlinked = await seedCohort(prisma, w.s);
    const learner = await free(w);
    await seedMembership(prisma, w.s, learner, unlinked);
    const row = await seedLegacy(prisma, w.s, learner);
    for (const status of ['completed', 'transferred']) {
      await expect(
        applyActiveTransition(prisma, w.s.tenantId, row, { status }),
      ).rejects.toMatchObject({ status: 409 });
    }
    await expect(
      prisma.student_enrollments.findFirstOrThrow({
        where: { id: row },
        select: { status: true },
      }),
    ).resolves.toEqual({ status: 'enrolled' });
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: the promotion guards treat a held learner as already enrolled in the year', async () => {
    const w = await world();
    const p = await placed(w);
    const other = await free(w);
    await expect(
      listStudentsActiveInYear(prisma, w.s.tenantId, w.s.yearId, [
        p.learner,
        other,
      ]),
    ).resolves.toEqual(new Set([p.learner]));
    const candidates = [
      { id: randomUUID(), student_id: p.learner },
      { id: randomUUID(), student_id: other },
    ];
    const split = await partitionAlreadyActiveInYear(
      prisma,
      w.s.tenantId,
      { academicYearId: w.s.yearId, toClassSectionId: randomUUID() },
      candidates,
    );
    expect(split.blocked.map((c) => c.student_id)).toEqual([p.learner]);
  });

  it('BP-PROGRESSION-WITHDRAW-001 FR-021: the legacy routes refuse to change an old row of a held learner-year', async () => {
    const w = await world();
    const gone = await withdrawn(w);
    const kept = await seedLegacy(prisma, w.s, await free(w));
    const statusOf = async (id: string) =>
      (await prisma.student_enrollments.findFirstOrThrow({ where: { id } }))
        .status;

    await expect(
      applyActiveTransition(prisma, w.s.tenantId, gone.row, {
        status: 'completed',
      }),
    ).rejects.toMatchObject({ status: 409 });
    const results = await prisma.$transaction((tx) =>
      batchWithdrawActiveEnrollments(
        tx,
        w.s.tenantId,
        [gone.row, kept],
        'moved away',
        audit,
        w.actorId,
      ),
    );
    expect(results).toEqual([
      {
        enrollmentId: gone.row,
        success: false,
        error: expect.stringMatching(/class placement/),
      },
      { enrollmentId: kept, success: true },
    ]);
    await expect(statusOf(gone.row)).resolves.toBe('enrolled');
    await expect(statusOf(kept)).resolves.toBe('withdrawn');
  });

  it('BP-ENROLMENT-CREATE-001 FR-020: each read is one school of one tenant: a sibling and another tenant are neither read nor counted', async () => {
    const tenant = await seedTenant(prisma);
    const mine = await seedSchool(prisma, tenant);
    const sibling = await seedSchool(prisma, tenant);
    const foreign = await seedSchool(prisma, await seedTenant(prisma));
    const placeIn = async (s: SeededSchool, link = true) => {
      const cohort = await seedCohort(prisma, s);
      if (link) await publishLink(prisma, s, cohort);
      const learner = await seedStudent(prisma, s);
      await seedMembership(prisma, s, learner, cohort);
      return learner;
    };
    const theirs = await placeIn(sibling);
    await placeIn(foreign);
    const unplaced = await placeIn(mine, false);
    const old = await seedStudent(prisma, mine);
    await seedLegacy(prisma, mine, old);
    const scope = (s: SeededSchool) => ({
      tenantId: s.tenantId,
      organizationId: s.schoolId,
    });
    const count = async (at: SeededSchool, of: SeededSchool) =>
      (await rosterCounts(prisma, scope(at), [of.sectionId])).get(of.sectionId);

    // The old row counts; an unplaced member occupies no section.
    await expect(count(mine, mine)).resolves.toBe(1);
    await expect(count(sibling, sibling)).resolves.toBe(1);
    // Another school's section is nobody's here.
    await expect(count(sibling, mine)).resolves.toBe(0);
    await expect(count(mine, foreign)).resolves.toBe(0);

    await expect(
      currentEnrolmentOfLearner(prisma, scope(sibling), theirs, sibling.yearId),
    ).resolves.toMatchObject({
      current: { source: 'membership', classSectionId: sibling.sectionId },
      heldByMembership: true,
    });
    await expect(
      currentEnrolmentOfLearner(prisma, scope(mine), theirs, sibling.yearId),
    ).resolves.toEqual({ current: null, heldByMembership: false });
    await expect(
      currentEnrolmentOfLearner(prisma, scope(mine), unplaced, mine.yearId),
    ).resolves.toMatchObject({
      current: { source: 'membership', classSectionId: null },
      heldByMembership: true,
    });
    await expect(
      currentEnrolmentOfLearner(prisma, scope(mine), old, mine.yearId),
    ).resolves.toMatchObject({
      current: { source: 'legacy', classSectionId: mine.sectionId },
      heldByMembership: false,
    });
    await expect(
      learnersHeldByMembership(prisma, foreign.tenantId, sibling.yearId, [
        theirs,
      ]),
    ).resolves.toEqual(new Set());
  });
});
