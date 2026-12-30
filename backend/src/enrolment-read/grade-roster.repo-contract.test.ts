/**
 * Feature 96 FR-016 (AC5): the grade roster (sheet, draft write and submission
 * completeness) on the whole migration chain.
 */
import type { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from '../academic-publication/academic-publication-actor.helper';
import { readGradeDraftCohort } from '../academic-publication/grade-draft-cohort.helper';
import * as target from '../academic-publication/grade-target.helper';
import { Prisma } from '@prisma/client';
import { ACADEMIC_PUBLICATION_OPERATIONS } from '../common/capabilities/academic-publication.capabilities';
import {
  publishLink,
  seedCohort,
  seedLegacy,
  seedMembership,
  seedSchool,
  seedStudent,
  seedTenant,
  startChainDb,
  type SeededSchool,
} from './enrolment-read-db.spec-helper';

describe('FR-016 grade roster', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let school: SeededSchool;
  let other: SeededSchool;
  let member = '';
  let legacy = '';
  let both = '';
  let unplaced = '';
  let lonely = '';

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    const tenant = await seedTenant(prisma);
    school = await seedSchool(prisma, tenant);
    other = await seedSchool(prisma, tenant);
    const linked = await seedCohort(prisma, school);
    const unlinked = await seedCohort(prisma, school);
    await publishLink(prisma, school, linked);
    member = await seedStudent(prisma, school);
    legacy = await seedStudent(prisma, school);
    both = await seedStudent(prisma, school);
    unplaced = await seedStudent(prisma, school);
    await seedMembership(prisma, school, member, linked);
    await seedLegacy(prisma, school, legacy);
    await seedLegacy(prisma, school, both);
    await seedMembership(prisma, school, both, linked);
    // Also holds a legacy row, read until the cohort is linked.
    await seedLegacy(prisma, school, unplaced);
    await seedMembership(prisma, school, unplaced, unlinked);
    lonely = await seedStudent(prisma, school);
    await seedMembership(prisma, school, lonely, unlinked);
  }, 600_000);

  afterAll(async () => {
    await db.stop();
  });

  const actor = (s: SeededSchool): AcademicActor => ({
    tenantId: s.tenantId,
    organizationId: s.schoolId,
    actorId: s.schoolId,
    roles: [],
    operation: ACADEMIC_PUBLICATION_OPERATIONS.GRADE_DRAFT_SAVE,
  });
  const assessment = (classReferenceId: string) => ({
    id: school.sectionId,
    classReferenceId,
    subjectId: school.classId,
    maxValue: new Prisma.Decimal(10),
  });

  it.each(['classId', 'sectionId'] as const)(
    'AC5 the roster of an assessment (%s) has members and legacy learners once each',
    async (key) => {
      await expect(
        target.loadRosterLearnerIds(
          prisma,
          actor(school),
          assessment(school[key]),
        ),
      ).resolves.toEqual([member, legacy, both, unplaced].sort());
    },
  );

  it('AC5 the draft write accepts a member and refuses an unplaced one', async () => {
    const on = (learnerId: string, s = school) =>
      target.assertLearnerOnRoster(
        prisma,
        actor(s),
        assessment(school.classId),
        learnerId,
      );
    await expect(on(member)).resolves.toBeUndefined();
    await expect(on(both)).resolves.toBeUndefined();
    await expect(on(legacy)).resolves.toBeUndefined();
    await expect(on(unplaced)).resolves.toBeUndefined();
    await expect(on(lonely)).rejects.toMatchObject({
      code: 'GRADE.LEARNER.NOT_ON_ROSTER',
    });
    await expect(on(member, other)).rejects.toMatchObject({
      code: 'GRADE.LEARNER.NOT_ON_ROSTER',
    });
  });

  it('AC5 the grade sheet lists a member with a label', async () => {
    jest
      .spyOn(target, 'loadScopedAssessment')
      .mockResolvedValue(assessment(school.classId));
    jest.spyOn(target, 'assertLiveAssignment').mockResolvedValue(undefined);
    const sheet = await readGradeDraftCohort(
      prisma,
      actor(school),
      school.sectionId,
    );
    expect(sheet.learners.map((l) => l.learner_id)).toEqual(
      [member, legacy, both, unplaced].sort(),
    );
    expect(sheet.learners.every((l) => l.label.startsWith('ADM-'))).toBe(true);
    expect(sheet.truncated).toBe(false);
  });
});
