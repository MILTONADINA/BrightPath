/**
 * Feature 96 FR-016 (AC7): the student list on the whole migration chain.
 */
import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { listStudentsPage } from '../students/students-list-page.helper';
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

describe('FR-016 student list', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let school: SeededSchool;
  let other: SeededSchool;
  const ids = {
    member: '',
    legacy: '',
    both: '',
    unplaced: '',
    ended: '',
    lonely: '',
  };
  const enrolments: Record<string, string> = {};

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    const tenant = await seedTenant(prisma);
    school = await seedSchool(prisma, tenant);
    other = await seedSchool(prisma, tenant);
    const linked = await seedCohort(prisma, school);
    const unlinked = await seedCohort(prisma, school);
    await publishLink(prisma, school, linked);
    for (const key of [
      'member',
      'legacy',
      'both',
      'unplaced',
      'ended',
      'lonely',
    ] as const) {
      ids[key] = await seedStudent(prisma, school);
    }
    const join = (learner: string, cohort = linked) =>
      seedMembership(prisma, school, learner, cohort);
    enrolments.member = await join(ids.member);
    enrolments.legacy = await seedLegacy(prisma, school, ids.legacy);
    await seedLegacy(prisma, school, ids.both);
    enrolments.both = await join(ids.both);
    // Also holds a legacy row, read until the cohort is linked.
    enrolments.unplaced = await seedLegacy(prisma, school, ids.unplaced);
    await join(ids.unplaced, unlinked);
    await join(ids.lonely, unlinked);
    await seedLegacy(prisma, school, ids.ended);
    await prisma.enrolment_membership_ends.create({
      data: {
        tenant_id: school.tenantId,
        organization_id: school.schoolId,
        membership_id: await join(ids.ended),
        ended_on: new Date('2026-03-01T00:00:00Z'),
        effective_at: new Date('2026-03-01T06:00:00Z'),
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
        request_digest: 'f'.repeat(64),
        actor_id: randomUUID(),
      },
    });
  }, 600_000);

  afterAll(async () => {
    await db.stop();
  });

  const list = (filters: Parameters<typeof listStudentsPage>[2], s = school) =>
    listStudentsPage(prisma, s.tenantId, filters, {
      organization_id: s.schoolId,
    });
  const classOf = async (learnerId: string) => {
    const page = await list({ limit: 100 });
    const row = page.data.find((r) => r.id === learnerId);
    return row && 'student_enrollments' in row
      ? row.student_enrollments
      : undefined;
  };

  it('AC7 shows the class of a learner with a membership, once', async () => {
    for (const key of ['member', 'both'] as const) {
      await expect(classOf(ids[key])).resolves.toEqual([
        {
          id: enrolments[key],
          term_id: null,
          class_sections: {
            id: school.sectionId,
            classes: {
              id: school.classId,
              name: `Grade 4 ${school.schoolId}`,
            },
          },
        },
      ]);
    }
    await expect(classOf(ids.legacy)).resolves.toMatchObject([
      { id: enrolments.legacy, term_id: school.termId },
    ]);
  });

  it('AC7 an unplaced or ended membership shows no class', async () => {
    await expect(classOf(ids.lonely)).resolves.toEqual([]);
    await expect(classOf(ids.unplaced)).resolves.toMatchObject([
      { id: enrolments.unplaced },
    ]);
    await expect(classOf(ids.ended)).resolves.toEqual([]);
  });

  it('AC7 the class filter returns placed members and legacy learners, paged', async () => {
    const expected = [ids.member, ids.legacy, ids.both, ids.unplaced].sort();
    const first = await list({ classId: school.classId, limit: 2 });
    const second = await list({ classId: school.classId, limit: 2, page: 2 });
    expect(first.meta).toMatchObject({ total: 4, hasMore: true });
    expect([...first.data, ...second.data].map((r) => r.id).sort()).toEqual(
      expected,
    );
    const searched = await list({
      classId: school.classId,
      search: 'Learner',
    });
    expect(searched.data.map((r) => r.id).sort()).toEqual(expected);
  });

  it('AC7 another school filtering this class gets nobody', async () => {
    await expect(
      list({ classId: school.classId }, other),
    ).resolves.toMatchObject({ data: [], meta: { total: 0 } });
  });
});
