/**
 * Feature 96 FR-015 (ruling 2026-12-22): until a cohort is linked, a learner
 * with a legacy row is read from that row; after the link, from the membership;
 * never from both. All five journeys, on the whole migration chain.
 */
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { loadRosterLearnerIds } from '../academic-publication/grade-target.helper';
import { ACADEMIC_PUBLICATION_OPERATIONS } from '../common/capabilities/academic-publication.capabilities';
import { loadConfiguredRoster } from '../attendance/attendance-configured-session.helper';
import { validateStudentEnrollmentsForClass } from '../attendance/attendance-entries-enrollment.helper';
import { AuditService } from '../audit/audit.service';
import { EnrolmentExitService } from '../enrollments/enrolment-exit.service';
import {
  captureBatch,
  processPendingChunk,
} from '../finance-collection/obligations/finance-obligation-batch-write.helper';
import { FinanceObligationPayerSource } from '../finance-collection/obligations/finance-obligation-payer.helper';
import { listStudentsPage } from '../students/students-list-page.helper';
import { listCurrentEnrolments } from './current-enrolments.helper';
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

const session = new Date('2026-04-01T00:00:00Z');

describe('FR-015 an unlinked cohort drops nobody', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let school: SeededSchool;
  let userId = '';
  let cohort = '';
  const other = { classId: '', sectionId: '' };
  let both = '';
  let bothLegacy = '';
  let bothMembership = '';
  let memberOnly = '';

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    school = await seedSchool(prisma, await seedTenant(prisma));
    userId = await seedUser(prisma, school.tenantId);
    granted.push(school.schoolId);
    cohort = await seedCohort(prisma, school);
    const klass = await prisma.classes.create({
      data: {
        tenant_id: school.tenantId,
        organization_id: school.schoolId,
        academic_year_id: school.yearId,
        grade_level_id: school.gradeLevelId,
        name: 'Grade 4 B',
      },
    });
    const section = await prisma.class_sections.create({
      data: { tenant_id: school.tenantId, class_id: klass.id, name: 'West' },
    });
    other.classId = klass.id;
    other.sectionId = section.id;
    both = await seedStudent(prisma, school);
    memberOnly = await seedStudent(prisma, school);
    bothLegacy = await seedLegacy(prisma, school, both);
    bothMembership = await seedMembership(prisma, school, both, cohort);
    await seedMembership(prisma, school, memberOnly, cohort);
  }, 600_000);

  afterAll(async () => {
    await db.stop();
  });

  const roster = (classId: string) =>
    loadConfiguredRoster(
      prisma,
      school.tenantId,
      school.schoolId,
      classId,
      session,
    );
  const guard = (classId: string) =>
    validateStudentEnrollmentsForClass(
      prisma,
      [both],
      classId,
      school.tenantId,
      session,
    );
  const grades = (classReferenceId: string) =>
    loadRosterLearnerIds(
      prisma,
      {
        tenantId: school.tenantId,
        organizationId: school.schoolId,
        actorId: userId,
        roles: [],
        operation: ACADEMIC_PUBLICATION_OPERATIONS.GRADE_DRAFT_SAVE,
      },
      {
        id: randomUUID(),
        classReferenceId,
        subjectId: randomUUID(),
        maxValue: new Prisma.Decimal(10),
      },
    );
  const current = async (learnerId: string) =>
    (
      await listCurrentEnrolments(prisma, {
        tenantId: school.tenantId,
        organizationId: school.schoolId,
        learnerId,
      })
    ).data;
  const listed = async () => {
    const page = await listStudentsPage(
      prisma,
      school.tenantId,
      { limit: 100 },
      { organization_id: school.schoolId },
    );
    return new Map(
      page.data.map((row) => [
        row.id,
        'student_enrollments' in row
          ? row.student_enrollments.map((e) => e.id)
          : [],
      ]),
    );
  };
  const feeRun = async () => {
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
    return items.map((i) => ({
      student: i.student_id,
      enrolment: i.enrollment_id,
      outcome: i.outcome,
      reason: i.refusal_reason,
    }));
  };

  describe('before the link is published', () => {
    it('AC2 the helper reads the legacy row', async () => {
      await expect(current(both)).resolves.toMatchObject([
        { source: 'legacy', enrolmentId: bothLegacy },
      ]);
    });

    it('AC5 attendance keeps the learner on the legacy roster', async () => {
      await expect(roster(school.classId)).resolves.toEqual([both]);
      await expect(guard(school.classId)).resolves.toBeUndefined();
    });

    it('AC5 grades keep the learner on the legacy roster', async () => {
      await expect(grades(school.classId)).resolves.toEqual([both]);
    });

    it('AC7 the student list keeps the legacy class', async () => {
      const rows = await listed();
      expect(rows.get(both)).toEqual([bothLegacy]);
      expect(rows.get(memberOnly)).toEqual([]);
    });

    it('AC6 the fee run bills the legacy row and prints a refusal line for a learner it cannot place', async () => {
      const lines = await feeRun();
      expect(lines).toHaveLength(2);
      expect(lines).toEqual(
        expect.arrayContaining([
          {
            student: both,
            enrolment: bothLegacy,
            outcome: 'issued',
            reason: null,
          },
          {
            student: memberOnly,
            enrolment: null,
            outcome: 'refused',
            reason: 'stale_enrollment',
          },
        ]),
      );
    });

    it('AC4 withdrawing by the legacy row ends the unlinked membership too', async () => {
      const learner = await seedStudent(prisma, school);
      const legacyId = await seedLegacy(prisma, school, learner);
      const membershipId = await seedMembership(
        prisma,
        school,
        learner,
        cohort,
      );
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
      await expect(current(learner)).resolves.toEqual([]);
      await expect(roster(school.classId)).resolves.not.toContain(learner);
      await expect(
        prisma.enrolment_membership_ends.count({
          where: { membership_id: membershipId },
        }),
      ).resolves.toBe(1);
    });
  });

  describe('a membership id withdrawn while unlinked', () => {
    it('AC4 the learner leaves, legacy row included', async () => {
      const learner = await seedStudent(prisma, school);
      await seedLegacy(prisma, school, learner);
      const membershipId = await seedMembership(
        prisma,
        school,
        learner,
        cohort,
      );
      await new EnrolmentExitService(prisma, new AuditService(prisma)).withdraw(
        {
          tenantId: school.tenantId,
          actorId: userId,
          scope: { tenantWide: false, organizationIds: [] },
        },
        membershipId,
        {
          effective_at: '2026-03-02T09:00:00.000Z',
          reason_code: 'VOLUNTARY',
          intent_id: randomUUID(),
        },
      );
      await expect(current(learner)).resolves.toEqual([]);
      await expect(roster(school.classId)).resolves.not.toContain(learner);
    });
  });

  describe('after the link is published', () => {
    beforeAll(async () => {
      await publishLink(prisma, school, cohort, other.sectionId);
    });

    it('AC2 the helper reads the membership, once', async () => {
      await expect(current(both)).resolves.toMatchObject([
        { source: 'membership', enrolmentId: bothMembership },
      ]);
    });

    it('AC5 attendance and grades move the learner to the linked section', async () => {
      await expect(roster(other.classId)).resolves.toEqual(
        [both, memberOnly].sort(),
      );
      await expect(roster(school.classId)).resolves.not.toContain(both);
      await expect(guard(other.classId)).resolves.toBeUndefined();
      await expect(guard(school.classId)).rejects.toMatchObject({
        response: { code: 'STUDENT.NOT_ENROLLED' },
      });
      await expect(grades(other.classId)).resolves.toEqual(
        [both, memberOnly].sort(),
      );
      await expect(grades(school.classId)).resolves.not.toContain(both);
    });

    it('AC7 the student list shows only the membership class', async () => {
      expect((await listed()).get(both)).toEqual([bothMembership]);
    });

    it('AC6 the fee run captures the membership, once', async () => {
      const lines = (await feeRun()).filter((l) => l.student === both);
      expect(lines).toMatchObject([{ enrolment: bothMembership }]);
    });
  });
});
