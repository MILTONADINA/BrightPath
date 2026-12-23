/**
 * Feature 96 FR-013..FR-016: one test per guard of the current-enrolments reads,
 * against stored rows of two schools and two tenants on the whole migration
 * chain. Removing a guard fails its test.
 */
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertLearnerOnRoster,
  loadRosterLearnerIds,
} from '../academic-publication/grade-target.helper';
import { AuditService } from '../audit/audit.service';
import { ACADEMIC_PUBLICATION_OPERATIONS } from '../common/capabilities/academic-publication.capabilities';
import { EnrolmentExitService } from '../enrollments/enrolment-exit.service';
import {
  captureBatch,
  processPendingChunk,
} from '../finance-collection/obligations/finance-obligation-batch-write.helper';
import { FinanceObligationPayerSource } from '../finance-collection/obligations/finance-obligation-payer.helper';
import { feeRoster, unspokenFor } from './fee-roster.helper';
import { findMembershipEnd, openMembershipIds } from './membership-exit.helper';
import { loadMembershipFacts } from './membership-facts.helper';
import { membershipRoster, schoolOfClass } from './membership-roster.helper';
import {
  publishLink,
  seedCohort,
  seedFeeVersion,
  seedLegacy,
  seedMembership,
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
    schoolCapabilityGrants: jest.fn(async () =>
      granted.map((organizationId) => ({
        organizationId,
        capability: 'BP-PROGRESSION-WITHDRAW-001',
      })),
    ),
  };
});

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe('FR-015 guards on stored rows', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let school: SeededSchool;
  let sibling: SeededSchool;
  let foreign: SeededSchool;
  let userId = '';
  let linked = '';
  let west = '';

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    const tenant = await seedTenant(prisma);
    school = await seedSchool(prisma, tenant);
    sibling = await seedSchool(prisma, tenant);
    foreign = await seedSchool(prisma, await seedTenant(prisma));
    userId = await seedUser(prisma, tenant);
    granted.push(school.schoolId);
    linked = await seedCohort(prisma, school);
    west = (
      await prisma.class_sections.create({
        data: {
          tenant_id: school.tenantId,
          class_id: school.classId,
          name: 'West',
        },
      })
    ).id;
    await publishLink(prisma, school, linked, west);
  }, 600_000);

  afterAll(async () => {
    await db.stop();
  });

  const scopeOf = (s: SeededSchool) => ({
    tenantId: s.tenantId,
    organizationId: s.schoolId,
  });

  /** A learner of the school holding one membership of the cohort. */
  async function member(s: SeededSchool, cohort: string, from?: string) {
    const learner = await seedStudent(prisma, s);
    return {
      learner,
      id: await seedMembership(prisma, s, learner, cohort, from),
    };
  }

  const remove = (learner: string, on: string) =>
    prisma.students.update({
      where: { id: learner },
      data: { deleted_at: day(on) },
    });

  const feeScope = (s: SeededSchool, yearId = s.yearId, termId = '') => ({
    ...scopeOf(s),
    academicYearId: yearId,
    gradeLevelId: null,
    termId: termId || null,
  });

  /** A second academic year of the school, with its own published calendar. */
  async function nextYear(s: SeededSchool) {
    const scope = { tenant_id: s.tenantId, organization_id: s.schoolId };
    const year = await prisma.academic_years.create({
      data: {
        tenant_id: s.tenantId,
        name: `2027 ${randomUUID()}`,
        start_date: day('2027-01-01'),
        end_date: day('2027-12-31'),
        status: 'active',
      },
    });
    const calendar = await prisma.academic_calendar_versions.create({
      data: {
        ...scope,
        academic_year_id: year.id,
        version_no: 1,
        status: 'draft',
        created_by: randomUUID(),
      },
    });
    await prisma.academic_calendar_terms.create({
      data: {
        ...scope,
        version_id: calendar.id,
        term_no: 1,
        label: 'Term 1',
        starts_on: day('2027-01-05'),
        ends_on: day('2027-04-03'),
      },
    });
    await prisma.$executeRaw(Prisma.sql`
      SELECT public.academic_calendar_publish(
        ${s.tenantId}::uuid, ${s.schoolId}::uuid, ${calendar.id}::uuid, ${randomUUID()}::uuid)`);
    return { ...s, yearId: year.id, calendarId: calendar.id };
  }

  it('F3 a drafted link places nobody until a second person publishes it', async () => {
    const cohort = await seedCohort(prisma, school);
    await prisma.cohort_section_link_versions.create({
      data: {
        tenant_id: school.tenantId,
        organization_id: school.schoolId,
        cohort_version_id: cohort,
        class_section_id: school.sectionId,
        version_no: 1,
        status: 'draft',
        drafted_by: randomUUID(),
      },
    });
    const { learner } = await member(school, cohort);
    const facts = await loadMembershipFacts(prisma, {
      ...scopeOf(school),
      learnerIds: [learner],
    });
    expect(facts.placed).toEqual([]);
    expect(facts.unplaced).toMatchObject([{ learnerId: learner }]);
  });

  it('F4 an end fact is found only inside its own school', async () => {
    const { id } = await member(sibling, await seedCohort(prisma, sibling));
    await prisma.enrolment_membership_ends.create({
      data: {
        tenant_id: sibling.tenantId,
        organization_id: sibling.schoolId,
        membership_id: id,
        ended_on: day('2026-03-01'),
        effective_at: day('2026-03-01'),
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
        request_digest: 'f'.repeat(64),
        actor_id: randomUUID(),
      },
    });
    const by = { membership_id: id };
    await expect(
      findMembershipEnd(prisma, scopeOf(school), by),
    ).resolves.toBeNull();
    await expect(
      findMembershipEnd(prisma, scopeOf(sibling), by),
    ).resolves.toMatchObject(by);
  });

  it('F4 the open memberships of a learner are those of the school', async () => {
    const other = await member(sibling, await seedCohort(prisma, sibling));
    await expect(
      openMembershipIds(prisma, scopeOf(school), other.learner),
    ).resolves.toEqual([]);
    await expect(
      openMembershipIds(prisma, scopeOf(sibling), other.learner),
    ).resolves.toEqual([other.id]);
  });

  it('F4 the school of a class is read only inside its tenant', async () => {
    await expect(
      schoolOfClass(prisma, foreign.tenantId, school.classId),
    ).resolves.toBeNull();
    await expect(
      schoolOfClass(prisma, school.tenantId, school.classId),
    ).resolves.toBe(school.schoolId);
  });

  it('F4 a term row of another tenant puts nobody in a fee run', async () => {
    const { learner } = await member(school, linked);
    // Nothing in the database ties a term's tenant to its year's tenant.
    const stray = await prisma.terms.create({
      data: {
        tenant_id: foreign.tenantId,
        academic_year_id: school.yearId,
        name: 'Stray',
        number: 9,
        start_date: day('2026-01-01'),
        end_date: day('2026-12-31'),
      },
    });
    const placed = async (termId: string) =>
      (
        await feeRoster(prisma, feeScope(school, school.yearId, termId), [
          learner,
        ])
      ).placed.map((m) => m.learnerId);
    await expect(placed(stray.id)).resolves.toEqual([]);
    await expect(placed(school.termId)).resolves.toEqual([learner]);
  });

  it('F4 a legacy row of another school does not speak for a learner', async () => {
    const learner = await seedStudent(prisma, sibling);
    await seedLegacy(prisma, sibling, learner);
    const ask = (organizationId: string) =>
      unspokenFor(
        prisma,
        {
          tenantId: school.tenantId,
          organizationId,
          academicYearId: sibling.yearId,
        },
        [{ learnerId: learner }],
        new Set(),
      );
    await expect(ask(school.schoolId)).resolves.toEqual([learner]);
    await expect(ask(sibling.schoolId)).resolves.toEqual([]);
  });

  it('F5 a legacy withdrawal ends only the memberships of its own year', async () => {
    const later = await nextYear(school);
    const { learner, id: thisYear } = await member(school, linked);
    const nextId = await seedMembership(
      prisma,
      later,
      learner,
      await seedCohort(prisma, later),
      '2027-01-05',
    );
    const legacyId = await seedLegacy(prisma, school, learner);
    await new EnrolmentExitService(prisma, new AuditService(prisma)).withdraw(
      {
        tenantId: school.tenantId,
        actorId: userId,
        scope: { tenantWide: false, organizationIds: [] },
      },
      legacyId,
      {
        effective_at: '2026-03-02T09:00:00.000Z',
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
      },
    );
    const ends = await prisma.enrolment_membership_ends.findMany({
      where: { membership_id: { in: [thisYear, nextId] } },
      select: { membership_id: true },
    });
    expect(ends).toEqual([{ membership_id: thisYear }]);
  });

  it('F5 an unplaced member of another year is not in this year fee run', async () => {
    const later = await nextYear(school);
    const { learner } = await member(
      later,
      await seedCohort(prisma, later),
      '2027-01-05',
    );
    const unplaced = async (yearId: string) =>
      (
        await feeRoster(prisma, feeScope(school, yearId), [learner])
      ).unplaced.map((m) => m.learnerId);
    await expect(unplaced(school.yearId)).resolves.toEqual([]);
    await expect(unplaced(later.yearId)).resolves.toEqual([learner]);
  });

  it('F5 a removed learner is on no roster, placed or unplaced', async () => {
    const placed = await member(school, linked);
    const unplaced = await member(school, await seedCohort(prisma, school));
    const ids = [placed.learner, unplaced.learner];
    await remove(placed.learner, '2026-03-10');
    await remove(unplaced.learner, '2026-03-10');
    const roster = await membershipRoster(
      prisma,
      { ...scopeOf(school), learnerIds: ids },
      () => true,
    );
    expect([roster.placed, roster.unplaced]).toEqual([[], []]);
  });

  it('F5 a dated roster keeps a learner removed after that day only', async () => {
    const { learner } = await member(school, linked);
    await remove(learner, '2026-03-10');
    const on = async (iso: string) =>
      (
        await membershipRoster(
          prisma,
          { ...scopeOf(school), learnerIds: [learner], asOf: day(iso) },
          () => true,
        )
      ).placed.map((m) => m.learnerId);
    await expect(on('2026-03-01')).resolves.toEqual([learner]);
    await expect(on('2026-04-01')).resolves.toEqual([]);
  });

  it('F5 a learner moved by a membership is refused on the old grade sheet', async () => {
    const learner = await seedStudent(prisma, school);
    await seedLegacy(prisma, school, learner);
    await seedMembership(prisma, school, learner, linked);
    const actor = {
      ...scopeOf(school),
      actorId: userId,
      roles: [],
      operation: ACADEMIC_PUBLICATION_OPERATIONS.GRADE_DRAFT_SAVE,
    };
    const sheet = (classReferenceId: string) => ({
      id: randomUUID(),
      classReferenceId,
      subjectId: randomUUID(),
      maxValue: new Prisma.Decimal(10),
    });
    await expect(
      assertLearnerOnRoster(prisma, actor, sheet(school.sectionId), learner),
    ).rejects.toMatchObject({ code: 'GRADE.LEARNER.NOT_ON_ROSTER' });
    await expect(
      assertLearnerOnRoster(prisma, actor, sheet(west), learner),
    ).resolves.toBeUndefined();
    await expect(
      loadRosterLearnerIds(prisma, actor, sheet(school.sectionId)),
    ).resolves.not.toContain(learner);
  });

  it('F5 issue refuses a captured legacy row that a membership has taken over', async () => {
    const learner = await seedStudent(prisma, school);
    await seedLegacy(prisma, school, learner);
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
    await seedMembership(prisma, school, learner, linked);
    await processPendingChunk(prisma, actor, batch);
    await expect(
      prisma.finance_obligation_batch_items.findFirst({
        where: { batch_id: batch.id, student_id: learner },
      }),
    ).resolves.toMatchObject({
      outcome: 'refused',
      refusal_reason: 'stale_enrollment',
    });
  });
});
