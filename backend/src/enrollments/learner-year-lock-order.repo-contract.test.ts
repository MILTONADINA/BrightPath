/**
 * Feature 96 FR-023: every locked writer takes the learner-year lock, sorted and
 * tenant first, before the cohort capacity lock and before any write or exclusive row lock.
 * The real writers run over the whole migration chain in PGlite, behind a client
 * that records what each transaction does and in which order.
 */
import { randomUUID } from 'node:crypto';
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BackupRestoreService } from '../backup/backup-restore.service';
import { isSerializationConflict } from '../common/serialization-conflict.helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { EnrolmentCreateController } from '../enrolment-create/enrolment-create.controller';
import { EnrolmentCreateService } from '../enrolment-create/enrolment-create.service';
import { EnrolmentPolicyController } from '../enrolment-create/enrolment-policy.controller';
import { EnrolmentPolicyService } from '../enrolment-create/enrolment-policy.service';
import { EnrolmentPrerequisiteController } from '../enrolment-create/enrolment-prerequisite.controller';
import { EnrolmentPrerequisiteService } from '../enrolment-create/enrolment-prerequisite.service';
import { currentEnrolmentOfLearner } from '../enrolment-read/current-enrolments.helper';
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
import { feeRoster } from '../enrolment-read/fee-roster.helper';
import { openMembershipIds } from '../enrolment-read/membership-exit.helper';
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
import { commitLearnerBatchItem } from './learner-batch/learner-batch-item-commit.helper';
import { LearnerBatchController } from './learner-batch/learner-batch.controller';
import { LearnerBatchService } from './learner-batch/learner-batch.service';
import { LOCKED_WRITERS } from './learner-year-writers.spec-helper';

type Event = { kind: 'year' | 'cohort' | 'rowlock' | 'write'; detail: string };
const WRITE_METHODS =
  /^(create|createMany|createManyAndReturn|update|updateMany|updateManyAndReturn|upsert|delete|deleteMany)$/;

/** What one raw statement does, from its text and first bound value. */
function classify(text: string, values: unknown[]): Event | null {
  const first = String(values[0] ?? '');
  if (first.startsWith('enrolment-learner-year:'))
    return { kind: 'year', detail: first };
  if (text.includes('academic_cohort:'))
    return { kind: 'cohort', detail: text };
  if (/FOR\s+(NO KEY\s+)?UPDATE/.test(text))
    return { kind: 'rowlock', detail: text };
  return null;
}

function watched(tx: object, events: Event[]): Prisma.TransactionClient {
  return new Proxy(tx, {
    get(target, key) {
      const value: unknown = Reflect.get(target, key);
      const name = String(key);
      if (name === '$executeRaw' || name === '$queryRaw') {
        const run = (value as (...a: unknown[]) => unknown).bind(target);
        return (first: unknown, ...rest: unknown[]) => {
          const tagged = Array.isArray(first);
          const sql = first as { strings: string[]; values: unknown[] };
          const event = classify(
            (tagged ? (first as string[]) : sql.strings).join('?'),
            tagged ? rest : sql.values,
          );
          if (event) events.push(event);
          return run(first, ...rest);
        };
      }
      if (name.startsWith('$') || typeof value !== 'object' || !value)
        return typeof value === 'function' ? value.bind(target) : value;
      return new Proxy(value, {
        get(model, method) {
          const call: unknown = Reflect.get(model, method);
          if (typeof call !== 'function') return call;
          return (...args: unknown[]) => {
            if (WRITE_METHODS.test(String(method)))
              events.push({ kind: 'write', detail: name });
            return (call as (...a: unknown[]) => unknown).apply(model, args);
          };
        },
      });
    },
  }) as Prisma.TransactionClient;
}

/** The real client, recording each interactive transaction into `log`. */
function recording(real: PrismaService, log: Event[][]): PrismaService {
  return new Proxy(real, {
    get(target, key) {
      if (key === '$transaction')
        return (
          work: (tx: Prisma.TransactionClient) => Promise<unknown>,
          options?: object,
        ) =>
          target.$transaction((tx) => {
            const events: Event[] = [];
            log.push(events);
            return work(watched(tx, events));
          }, options);
      const value: unknown = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

const ENROLMENT_TABLES = ['student_enrollments', 'enrolment_memberships'];

describe('BP-ENROLMENT-CREATE-001 FR-023: lock coverage and lock order', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let recorded: PrismaService;
  let audit: AuditService;
  let app: INestApplication;
  let session: NonNullable<AuthenticatedRequest['user']>;
  const log: Event[][] = [];
  const covered = new Set<string>();

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    recorded = recording(prisma, log);
    audit = new AuditService(prisma);
    const module = await Test.createTestingModule({
      controllers: [
        EnrolmentBatchController,
        EnrolmentCreateController,
        EnrolmentPolicyController,
        EnrolmentPrerequisiteController,
        LearnerBatchController,
      ],
      providers: [
        EnrolmentBatchService,
        EnrolmentCreateService,
        EnrolmentPolicyService,
        EnrolmentPrerequisiteService,
        LearnerBatchService,
        AuditService,
        { provide: PrismaService, useValue: recorded },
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

  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(path).send(body);

  /** A school with a linked cohort, a second section and a published policy. */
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
    await prisma.academic_years.update({
      where: { id: s.yearId },
      data: { end_date: new Date(Date.now() + 365 * 86_400_000) },
    });
    const cohort = await seedCohort(prisma, s);
    await publishLink(prisma, s, cohort);
    const actorId = await seedUser(prisma, tenant);
    await prisma.profiles.upsert({
      where: { id: actorId },
      create: {
        id: actorId,
        tenant_id: tenant,
        email: `${actorId}@example.test`,
      },
      update: { tenant_id: tenant },
    });
    await prisma.access_grants.create({
      data: {
        tenant_id: tenant,
        scope_kind: 'SCHOOL',
        organization_id: s.schoolId,
        principal_id: actorId,
        operations: [
          'BP-ENROLMENT-CREATE-001',
          'BP-ENROLMENT-BATCH-001',
          'BP-LEARNER-ONBOARD-BATCH-001',
        ],
        role: 'school_administrator',
        status: 'ACTIVE',
        effective_from: new Date(Date.now() - 86_400_000),
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
      },
    });
    session = { sub: actorId, tenant_id: tenant, email: 'admin@example.test' };
    const draft = await post('/enrolment-prerequisite-policies', {
      organization_id: s.schoolId,
      prerequisite_kinds: ['EXISTING_LEARNER'],
      intent_id: randomUUID(),
    });
    await post(`/enrolment-prerequisite-policies/${draft.body.id}/publish`, {
      organization_id: s.schoolId,
      intent_id: randomUUID(),
    });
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
  const rowFor = (w: World, learner: string) => ({
    student_id: learner,
    class_section_id: w.s.sectionId,
    grade_level_id: w.s.gradeLevelId,
    academic_year_id: w.s.yearId,
    tenant_id: w.s.tenantId,
  });
  const keyOf = (w: World, learner: string) =>
    `enrolment-learner-year:${w.s.tenantId}:${learner}:${w.s.yearId}`.toLowerCase();

  /**
   * Every transaction that wrote an enrolment table took the learner's key
   * before its first write, row lock or cohort lock.
   */
  function assertLockedFirst(w: World, learner: string, files: string[]) {
    const writing = log.filter((events) =>
      events.some(
        (e) => e.kind === 'write' && ENROLMENT_TABLES.includes(e.detail),
      ),
    );
    expect(writing.length).toBeGreaterThan(0);
    for (const events of writing) {
      const lock = events.findIndex((e) => e.kind === 'year');
      expect(lock).toBeGreaterThanOrEqual(0);
      expect(events.slice(0, lock)).toEqual([]);
      const keys = events.filter((e) => e.kind === 'year').map((e) => e.detail);
      expect(keys).toContain(keyOf(w, learner));
      // Sorted and tenant first; one helper call may repeat per transaction.
      expect(
        keys.every((k) =>
          k.startsWith(`enrolment-learner-year:${w.s.tenantId.toLowerCase()}:`),
        ),
      ).toBe(true);
    }
    files.forEach((file) => covered.add(file));
  }

  async function legacyLearner() {
    const w = await world();
    const learner = await free(w);
    const row = await seedLegacy(prisma, w.s, learner);
    log.length = 0;
    return { w, learner, row };
  }
  async function freeLearner() {
    const w = await world();
    const learner = await free(w);
    log.length = 0;
    return { w, learner };
  }
  const mutations = () =>
    new EnrollmentsMutationsService(
      recorded,
      audit,
      new EnrollmentsQueryService(recorded),
    );

  it('legacy single create', async () => {
    const { w, learner } = await freeLearner();
    await insertEnrollmentWithCapacity(
      recorded,
      rowFor(w, learner),
      audit,
      w.actorId,
    );
    assertLockedFirst(w, learner, ['enrollments/enrollment-capacity-guard.ts']);
  });

  it('bulk enrolment by rows', async () => {
    const { w, learner } = await freeLearner();
    await bulkEnrollRows(recorded, [rowFor(w, learner)]);
    assertLockedFirst(w, learner, [
      'enrollments/enrollment-bulk-capacity-guard.ts',
    ]);
  });

  it('bulk enrolment by learners', async () => {
    const { w, learner } = await freeLearner();
    await new EnrollmentsBulkService(recorded, audit).bulkEnrollStudents(
      [learner],
      w.s.sectionId,
      w.s.gradeLevelId,
      w.s.yearId,
      w.s.tenantId,
    );
    assertLockedFirst(w, learner, []);
  });

  it('transfer', async () => {
    const { w, learner, row } = await legacyLearner();
    await mutations().transfer(
      w.s.tenantId,
      row,
      w.west,
      w.s.gradeLevelId,
      w.actorId,
    );
    assertLockedFirst(w, learner, [
      'enrollments/enrollments-mutations-transfer.helper.ts',
    ]);
  });

  it('section promotion', async () => {
    const { w, learner } = await legacyLearner();
    await new EnrollmentsPromotionsService(recorded, audit).promote(
      w.s.tenantId,
      w.s.sectionId,
      w.west,
      w.s.gradeLevelId,
      w.s.yearId,
      w.actorId,
    );
    assertLockedFirst(w, learner, [
      'enrollments/enrollments-promotions.service.ts',
      'enrollments/enrollment-promotion-writer.ts',
    ]);
  });

  it('batch promotion', async () => {
    const { w, learner, row } = await legacyLearner();
    await new EnrollmentsPromotionsService(recorded, audit).batchPromote(
      w.s.tenantId,
      [row],
      w.west,
      w.s.gradeLevelId,
      w.s.yearId,
      w.actorId,
      w.s.yearId,
    );
    assertLockedFirst(w, learner, [
      'enrollments/enrollment-batch-promote.helper.ts',
    ]);
  });

  it('class assignment', async () => {
    const { w, learner } = await freeLearner();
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
    log.length = 0;
    await new StudentsEnrollOpsService(recorded, {} as never).assignToClass(
      profileId,
      w.s.classId,
      w.actorId,
      { tenantWide: true, organizationIds: [] },
    );
    assertLockedFirst(w, learner, ['students/students-enroll-ops.service.ts']);
  });

  it.each<[string, string, (w: World, row: string) => Promise<unknown>]>([
    [
      'withdraw',
      'enrollments/enrollment-status-guard.ts',
      (w, row) => mutations().withdraw(w.s.tenantId, row, 'left', w.actorId),
    ],
    [
      'complete',
      'enrollments/enrollment-status-guard.ts',
      (w, row) => mutations().complete(w.s.tenantId, row, w.actorId),
    ],
    [
      'batch withdrawal',
      'enrollments/enrollment-batch-withdraw.helper.ts',
      (w, row) =>
        new EnrollmentsBulkService(recorded, audit).batchWithdraw(
          w.s.tenantId,
          [row],
          'left',
          w.actorId,
        ),
    ],
    [
      'delete',
      'enrollments/enrollment-delete.helper.ts',
      (w, row) => mutations().delete(w.s.tenantId, row, w.actorId),
    ],
  ])('%s', async (_name, file, act) => {
    const { w, learner, row } = await legacyLearner();
    await act(w, row);
    assertLockedFirst(w, learner, [file]);
  });

  /** Two learners, the later id first, so an unsorted writer shows. */
  async function reversedPair() {
    const w = await world();
    const learners = [await free(w), await free(w)].sort().reverse();
    const rows: string[] = [];
    for (const learner of learners)
      rows.push(await seedLegacy(prisma, w.s, learner));
    log.length = 0;
    return { w, learners, rows };
  }
  async function reversedFree() {
    const w = await world();
    const learners = [await free(w), await free(w)].sort().reverse();
    log.length = 0;
    return { w, learners };
  }
  /** Each transaction takes its keys, first time each, in sorted order. */
  function assertSorted(w: World, learners: string[]) {
    const taken = log
      .map((events) => [
        ...new Set(
          events.filter((e) => e.kind === 'year').map((e) => e.detail),
        ),
      ])
      .filter((keys) => keys.length > 0);
    expect(taken.length).toBeGreaterThan(0);
    for (const keys of taken) {
      expect(keys).toEqual([...keys].sort());
      expect(keys).toEqual(learners.map((learner) => keyOf(w, learner)).sort());
    }
  }

  it('bulk enrolment by rows takes two learners in sorted order', async () => {
    const { w, learners } = await reversedFree();
    await bulkEnrollRows(
      recorded,
      learners.map((learner) => rowFor(w, learner)),
    );
    assertSorted(w, learners);
  });

  it('bulk enrolment by learners takes two learners in sorted order', async () => {
    const { w, learners } = await reversedFree();
    await new EnrollmentsBulkService(recorded, audit).bulkEnrollStudents(
      learners,
      w.s.sectionId,
      w.s.gradeLevelId,
      w.s.yearId,
      w.s.tenantId,
    );
    assertSorted(w, learners);
  });

  it('section promotion takes two learners in sorted order', async () => {
    const { w, learners } = await reversedPair();
    await new EnrollmentsPromotionsService(recorded, audit).promote(
      w.s.tenantId,
      w.s.sectionId,
      w.west,
      w.s.gradeLevelId,
      w.s.yearId,
      w.actorId,
    );
    assertSorted(w, learners);
  });

  it('batch promotion takes two learners in sorted order', async () => {
    const { w, learners, rows } = await reversedPair();
    await new EnrollmentsPromotionsService(recorded, audit).batchPromote(
      w.s.tenantId,
      rows,
      w.west,
      w.s.gradeLevelId,
      w.s.yearId,
      w.actorId,
      w.s.yearId,
    );
    assertSorted(w, learners);
  });

  it('batch withdrawal takes two learners in sorted order', async () => {
    const { w, learners, rows } = await reversedPair();
    await new EnrollmentsBulkService(recorded, audit).batchWithdraw(
      w.s.tenantId,
      rows,
      'left',
      w.actorId,
    );
    assertSorted(w, learners);
  });

  const authorized = async (w: World, learner: string): Promise<string> =>
    (
      await post('/enrolment-prerequisites', {
        organization_id: w.s.schoolId,
        learner_id: learner,
        prerequisite_kind: 'EXISTING_LEARNER',
        intent_id: randomUUID(),
      })
    ).body.id;

  it('single membership create, over its route', async () => {
    const { w, learner } = await freeLearner();
    const prerequisite_record_id = await authorized(w, learner);
    log.length = 0;
    const made = await post('/enrolment-memberships', {
      organization_id: w.s.schoolId,
      learner_id: learner,
      cohort_version_id: w.cohort,
      effective_from: '2026-01-05',
      prerequisite_record_id,
      intent_id: randomUUID(),
    });
    expect(made.status).toBe(201);
    assertLockedFirst(w, learner, [
      'enrolment-create/enrolment-create-transaction.helper.ts',
    ]);
  });

  it('batch placement item: the year lock before the cohort lock', async () => {
    const { w, learner } = await freeLearner();
    const { admission_number } = await prisma.students.findFirstOrThrow({
      where: { id: learner },
      select: { admission_number: true },
    });
    const intent_id = randomUUID();
    const batch = await post('/enrolment-batches', {
      organization_id: w.s.schoolId,
      cohort_version_id: w.cohort,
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
    const { id } = await prisma.learner_batches.findFirstOrThrow({
      where: { tenant_id: w.s.tenantId, intent_id },
      select: { id: true },
    });
    log.length = 0;
    await post(`/enrolment-batches/${id}/commit`, { intent_id });
    expect(log.some((t) => t.some((e) => e.kind === 'cohort'))).toBe(true);
    assertLockedFirst(w, learner, []);
  });

  it('learner batch committer: the year lock before the section row lock', async () => {
    const { w, learner } = await freeLearner();
    const { admission_number } = await prisma.students.findFirstOrThrow({
      where: { id: learner },
      select: { admission_number: true },
    });
    const intent_id = randomUUID();
    const created = await post('/enrollments/batches', {
      intent_id,
      organization_id: w.s.schoolId,
      academic_year_id: w.s.yearId,
      items: [
        {
          learner_number: admission_number,
          first_name: 'Learner',
          last_name: 'Batch',
          grade_level_id: w.s.gradeLevelId,
          class_section_id: w.s.sectionId,
          status: 'enrolled',
        },
      ],
    });
    expect(created.status).toBe(201);
    const { id: batchId } = await prisma.learner_batches.findFirstOrThrow({
      where: { tenant_id: w.s.tenantId, intent_id },
      select: { id: true },
    });
    const leaseOwner = randomUUID();
    await prisma.learner_batches.update({
      where: { id: batchId },
      data: {
        state: 'processing',
        pending_count: 1,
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
      data: {
        class_section_id: w.s.sectionId,
        grade_level_id: w.s.gradeLevelId,
        outcome: 'pending',
        error_code: null,
      },
    });
    log.length = 0;
    await recorded.$transaction((tx) =>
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
        0,
      ),
    );
    expect(log.some((t) => t.some((e) => e.kind === 'rowlock'))).toBe(true);
    assertLockedFirst(w, learner, [
      'enrollments/learner-batch/learner-batch-item-commit.helper.ts',
    ]);
  });

  it('every locked writer of the census has a case above', () => {
    expect([...covered].sort()).toEqual(
      LOCKED_WRITERS.map((w) => w.file).sort(),
    );
  });

  it.each(['40001', '40P01'])(
    'a raw statement that raises %s is read as a conflict',
    async (code) => {
      const failure = await prisma
        .$transaction((tx) =>
          tx.$executeRawUnsafe(
            `DO $$ BEGIN RAISE EXCEPTION USING ERRCODE = '${code}'; END $$`,
          ),
        )
        .then(
          () => null,
          (error: unknown) => error,
        );
      expect(failure).toMatchObject({ code: 'P2010' });
      expect(isSerializationConflict(failure)).toBe(true);
    },
  );

  it('a restore cannot put a stored enrolment back: refused, one open membership, a second placement refused', async () => {
    const { w, learner } = await legacyLearner();
    const rows = await prisma.student_enrollments.findMany({
      where: { tenant_id: w.s.tenantId },
      take: 10,
    });
    const membership = await seedMembership(prisma, w.s, learner, w.cohort);
    await expect(
      new BackupRestoreService(prisma).restoreData(w.s.tenantId, {
        tenantId: w.s.tenantId,
        tables: {
          student_enrollments: JSON.parse(JSON.stringify(rows)) as never,
        },
        metadata: { version: '1.0.0', tableCount: 1, totalRecords: 1 },
      } as never),
    ).rejects.toThrow('Restore is not supported for: student_enrollments');
    await expect(
      prisma.student_enrollments.count({
        where: { tenant_id: w.s.tenantId },
      }),
    ).resolves.toBe(rows.length);

    const school = { tenantId: w.s.tenantId, organizationId: w.s.schoolId };
    await expect(
      openMembershipIds(prisma, school, learner, w.s.yearId),
    ).resolves.toEqual([membership]);
    await expect(
      currentEnrolmentOfLearner(prisma, school, learner, w.s.yearId),
    ).resolves.toMatchObject({
      current: { source: 'membership', enrolmentId: membership },
    });
    const roster = await feeRoster(
      prisma,
      {
        ...school,
        academicYearId: w.s.yearId,
        gradeLevelId: null,
        termId: null,
      },
      [learner],
    );
    expect(roster.placed.map((m) => m.learnerId)).toEqual([learner]);
    expect(roster.superseded.length).toBeGreaterThan(0);

    const second = await seedCohort(prisma, w.s);
    const refused = await post('/enrolment-memberships', {
      organization_id: w.s.schoolId,
      learner_id: learner,
      cohort_version_id: second,
      effective_from: '2026-01-05',
      prerequisite_record_id: await authorized(w, learner),
      intent_id: randomUUID(),
    });
    expect(refused.status).toBe(409);
    expect(refused.body.code).toBe('ENROLMENT_DUPLICATE_ACTIVE');
    await expect(
      prisma.enrolment_memberships.count({ where: { learner_id: learner } }),
    ).resolves.toBe(1);
  });
});
