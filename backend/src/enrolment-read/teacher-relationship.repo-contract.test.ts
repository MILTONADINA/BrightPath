/**
 * Feature 96 FR-016: a teacher's relationship to a learner and the teacher's
 * student list include memberships, on the whole migration chain.
 */
import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { studentListScopeWhere } from '../common/student-list-scope.helper';
import { teacherTeachesStudent } from '../guardians/guardians-teacher-relationship.helper';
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
} from './enrolment-read-db.spec-helper';

describe('FR-016 teacher relationship', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let school: SeededSchool;
  let teacher = '';
  let otherTeacher = '';
  const ids = { member: '', legacy: '', unlinked: '', moved: '', ended: '' };

  async function staffFor(userId: string) {
    const staff = await prisma.staff.create({
      data: {
        tenant_id: school.tenantId,
        organization_id: school.schoolId,
        user_id: userId,
        staff_number: randomUUID().slice(0, 18),
        employee_type: 'teaching',
        designation: 'Teacher',
        gender: 'female',
        phone: '0700000000',
        hire_date: new Date('2026-01-05T00:00:00Z'),
      },
      select: { id: true },
    });
    return staff.id;
  }

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    school = await seedSchool(prisma, await seedTenant(prisma));
    await prisma.academic_years.update({
      where: { id: school.yearId },
      data: { is_current: true },
    });
    await prisma.class_sections.update({
      where: { id: school.sectionId },
      data: { academic_year_id: school.yearId },
    });
    teacher = await seedUser(prisma, school.tenantId);
    otherTeacher = await seedUser(prisma, school.tenantId);
    const staffId = await staffFor(teacher);
    await staffFor(otherTeacher);
    await prisma.class_sections.update({
      where: { id: school.sectionId },
      data: { class_teacher_id: staffId },
    });
    // A second section of the same year that the teacher does not hold.
    const klass = await prisma.classes.create({
      data: {
        tenant_id: school.tenantId,
        organization_id: school.schoolId,
        academic_year_id: school.yearId,
        grade_level_id: school.gradeLevelId,
        name: 'Grade 4 B',
      },
    });
    const elsewhere = await prisma.class_sections.create({
      data: {
        tenant_id: school.tenantId,
        class_id: klass.id,
        academic_year_id: school.yearId,
        name: 'West',
      },
    });
    const mine = await seedCohort(prisma, school);
    const theirs = await seedCohort(prisma, school);
    const unlinked = await seedCohort(prisma, school);
    await publishLink(prisma, school, mine);
    await publishLink(prisma, school, theirs, elsewhere.id);
    for (const key of [
      'member',
      'legacy',
      'unlinked',
      'moved',
      'ended',
    ] as const)
      ids[key] = await seedStudent(prisma, school);
    await seedMembership(prisma, school, ids.member, mine);
    await seedLegacy(prisma, school, ids.legacy);
    await seedLegacy(prisma, school, ids.unlinked);
    await seedMembership(prisma, school, ids.unlinked, unlinked);
    await seedLegacy(prisma, school, ids.moved);
    await seedMembership(prisma, school, ids.moved, theirs);
    await prisma.enrolment_membership_ends.create({
      data: {
        tenant_id: school.tenantId,
        organization_id: school.schoolId,
        membership_id: await seedMembership(prisma, school, ids.ended, mine),
        ended_on: new Date('2026-03-01T00:00:00Z'),
        effective_at: new Date('2026-03-01T06:00:00Z'),
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        actor_id: randomUUID(),
      },
    });
  }, 600_000);

  afterAll(async () => {
    await db.stop();
  });

  const teaches = (userId: string, learnerId: string) =>
    teacherTeachesStudent(
      prisma,
      school.tenantId,
      userId,
      learnerId,
      school.schoolId,
    );

  it('AC9 a teacher teaches a member placed in the section they hold', async () => {
    await expect(teaches(teacher, ids.member)).resolves.toBe(true);
    await expect(teaches(otherTeacher, ids.member)).resolves.toBe(false);
  });

  it('AC9 legacy and unlinked learners stay taught; moved and ended ones do not', async () => {
    await expect(teaches(teacher, ids.legacy)).resolves.toBe(true);
    await expect(teaches(teacher, ids.unlinked)).resolves.toBe(true);
    await expect(teaches(teacher, ids.moved)).resolves.toBe(false);
    await expect(teaches(teacher, ids.ended)).resolves.toBe(false);
  });

  it('AC9 the teacher list holds exactly the taught learners', async () => {
    const scope = await studentListScopeWhere(prisma, school.tenantId, {
      userId: teacher,
      authorizedRoleRows: [
        { role: 'teacher', organization_id: school.schoolId },
      ],
    });
    const rows = await prisma.students.findMany({
      where: { tenant_id: school.tenantId, ...scope },
      select: { id: true },
    });
    expect(rows.map((r) => r.id).sort()).toEqual(
      [ids.member, ids.legacy, ids.unlinked].sort(),
    );
  });
});
