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
import { AuditService } from '../audit/audit.service';
import { EnrolmentCreateService } from '../enrolment-create/enrolment-create.service';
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

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    blind = blindOutsideTransactions(prisma);
    audit = new AuditService(prisma);
  }, 600_000);

  afterAll(async () => {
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
    await expect(
      bulkEnrollRows(blind, [rowFor(w, learner)]),
    ).resolves.toEqual({ count: 0, skipped: 1 });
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

  it('BP-PROGRESSION-WITHDRAW-001 FR-023: both promotion writers decide inside their transactions', async () => {
    const w = await world();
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

  /** The single membership route's service, with its real grant. */
  async function place(w: World, learner: string, cohortId: string) {
    await prisma.access_grants.createMany({
      data: [
        {
          tenant_id: w.s.tenantId,
          scope_kind: 'SCHOOL',
          organization_id: w.s.schoolId,
          principal_id: w.actorId,
          operations: ['BP-ENROLMENT-CREATE-001'],
          role: 'school_administrator',
          status: 'ACTIVE',
          effective_from: new Date(Date.now() - 86_400_000),
          granted_by: randomUUID(),
          intent_id: randomUUID(),
          request_digest: 'a'.repeat(64),
          grant_key: `${w.actorId}${w.s.schoolId}`.replace(/-/g, ''),
        },
      ],
      skipDuplicates: true,
    });
    const prerequisite = await prisma.enrolment_prerequisite_records.create({
      data: {
        tenant_id: w.s.tenantId,
        organization_id: w.s.schoolId,
        learner_id: learner,
        prerequisite_kind: 'EXISTING_LEARNER',
        authorized_by: randomUUID(),
      },
      select: { id: true },
    });
    return new EnrolmentCreateService(prisma).create(w.s.tenantId, w.actorId, {
      organization_id: w.s.schoolId,
      learner_id: learner,
      cohort_version_id: cohortId,
      effective_from: '2026-01-05',
      prerequisite_record_id: prerequisite.id,
      intent_id: randomUUID(),
    });
  }
  const openMemberships = (learner: string) =>
    prisma.enrolment_memberships.count({ where: { learner_id: learner } });

  it('BP-ENROLMENT-CREATE-001 FR-023: a second cohort of the year is refused; an old row and an ended membership are not in the way', async () => {
    const w = await world();
    await prisma.enrolment_prerequisite_policy_versions.create({
      data: {
        tenant_id: w.s.tenantId,
        organization_id: w.s.schoolId,
        version_no: 1,
        status: 'published',
        configuration: { prerequisite_kinds: ['EXISTING_LEARNER'] },
        intent_id: randomUUID(),
        request_digest: 'c'.repeat(64),
        published_by: randomUUID(),
        published_at: new Date(),
      },
    });
    const second = await seedCohort(prisma, w.s);
    const learner = await free(w);
    await seedLegacy(prisma, w.s, learner);
    await expect(place(w, learner, w.cohort)).resolves.toMatchObject({
      learner_id: learner,
    });
    await expect(place(w, learner, second)).rejects.toMatchObject({
      response: { code: 'ENROLMENT_DUPLICATE_ACTIVE' },
    });
    await expect(openMemberships(learner)).resolves.toBe(1);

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
    await expect(place(w, learner, second)).resolves.toMatchObject({
      learner_id: learner,
    });
  });
});
