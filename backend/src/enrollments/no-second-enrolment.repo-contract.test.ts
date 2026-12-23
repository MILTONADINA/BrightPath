/**
 * Feature 96 FR-017/FR-018: a learner the membership store holds is never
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
import {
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
const FULL = 'ENROLMENT.BATCH.CAPACITY_CHANGED';

describe('BP-ENROLMENT-CREATE-001 no second enrolment', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let audit: AuditService;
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

  /** A standalone school with a linked cohort and an administrator's grant. */
  async function world() {
    const tenant = await seedTenant(prisma);
    const s = await seedSchool(prisma, tenant);
    const cohort = await seedCohort(prisma, s);
    await publishLink(prisma, s, cohort);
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

  /** Placed by membership only. */
  async function placed(w: World) {
    const learner = await seedStudent(prisma, w.s);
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

  const free = (w: World) => seedStudent(prisma, w.s);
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
        lease_owner: leaseOwner,
        lease_expires_at: new Date(Date.now() + 600_000),
      },
    });
    await prisma.learner_batch_items.updateMany({
      where: { batch_id: batchId },
      data: {
        class_section_id: w.s.sectionId,
        grade_level_id: w.s.gradeLevelId,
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

  it('BP-ENROLMENT-CREATE-001 FR-017: the roster batch route writes no stored enrolment for a placed learner', async () => {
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

  it('BP-ENROLMENT-CREATE-001 FR-017: the batch committer refuses a placed learner and a withdrawn one, and enrols a free one', async () => {
    const w = await world();
    const p = await placed(w);
    const gone = await withdrawn(w);
    const other = await free(w);
    await expect(
      decide(w, [p.learner, gone.learner, other]),
    ).resolves.toEqual([
      ['conflicted', EXISTS],
      ['conflicted', EXISTS],
      ['committed', null],
    ]);
    await expect(stored(p.learner)).resolves.toBe(0);
    await expect(stored(gone.learner)).resolves.toBe(1);
  });

  it('BP-ENROLMENT-CREATE-001 FR-017: the batch committer counts placed members and not the old row of a withdrawn learner', async () => {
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

  it('BP-ENROLMENT-CREATE-001 FR-017: single create refuses a held learner-year and counts placed members', async () => {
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

  it('BP-ENROLMENT-CREATE-001 FR-017: bulk enrolment skips held learner-years and counts placed members', async () => {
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

  it('BP-ENROLMENT-CREATE-001 FR-017: the promotion guards treat a held learner as already enrolled in the year', async () => {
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

  it('BP-PROGRESSION-WITHDRAW-001 FR-018: the legacy routes refuse to change an old row of a held learner-year', async () => {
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
});
