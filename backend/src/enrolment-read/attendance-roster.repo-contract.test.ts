/**
 * Feature 96 FR-016 (AC5): the attendance roster and the direct-entry enrolment
 * guard on the whole migration chain.
 */
import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { loadConfiguredRoster } from '../attendance/attendance-configured-session.helper';
import { validateStudentEnrollmentsForClass } from '../attendance/attendance-entries-enrollment.helper';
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

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe('FR-016 attendance roster', () => {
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
    later: '',
    lonely: '',
  };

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
      'later',
      'lonely',
    ] as const) {
      ids[key] = await seedStudent(prisma, school);
    }
    await seedMembership(prisma, school, ids.member, linked);
    await seedLegacy(prisma, school, ids.legacy);
    await seedLegacy(prisma, school, ids.both);
    await seedMembership(prisma, school, ids.both, linked);
    // Also holds a legacy row, read until the cohort is linked.
    await seedLegacy(prisma, school, ids.unplaced);
    await seedMembership(prisma, school, ids.unplaced, unlinked);
    await seedMembership(prisma, school, ids.lonely, unlinked);
    await seedMembership(prisma, school, ids.later, linked, '2026-05-01');
    const ended = await seedMembership(prisma, school, ids.ended, linked);
    await prisma.enrolment_membership_ends.create({
      data: {
        tenant_id: school.tenantId,
        organization_id: school.schoolId,
        membership_id: ended,
        ended_on: day('2026-03-01'),
        effective_at: new Date('2026-03-01T06:00:00Z'),
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
        request_digest: 'd'.repeat(64),
        actor_id: randomUUID(),
      },
    });
  }, 600_000);

  afterAll(async () => {
    await db.stop();
  });

  const roster = (date: string, s = school, classId = school.classId) =>
    loadConfiguredRoster(prisma, s.tenantId, s.schoolId, classId, day(date));

  it('AC5 the roster of the linked section has members and legacy learners once each', async () => {
    await expect(roster('2026-04-01')).resolves.toEqual(
      [ids.member, ids.legacy, ids.both, ids.unplaced].sort(),
    );
  });

  it('AC5 the roster is as of the session date', async () => {
    await expect(roster('2026-02-01')).resolves.toEqual(
      [ids.member, ids.legacy, ids.both, ids.unplaced, ids.ended].sort(),
    );
    await expect(roster('2026-05-02')).resolves.toEqual(
      [ids.member, ids.legacy, ids.both, ids.unplaced, ids.later].sort(),
    );
  });

  it('AC5 another school reads nobody', async () => {
    await expect(roster('2026-04-01', other, school.classId)).resolves.toEqual(
      [],
    );
  });

  it('AC5 the direct-entry guard accepts exactly the roster', async () => {
    const check = (studentIds: string[]) =>
      validateStudentEnrollmentsForClass(
        prisma,
        studentIds,
        school.classId,
        school.tenantId,
        day('2026-04-01'),
      );
    await expect(
      check([ids.member, ids.legacy, ids.both]),
    ).resolves.toBeUndefined();
    await expect(check([ids.unplaced])).resolves.toBeUndefined();
    await expect(check([ids.lonely, ids.ended])).rejects.toMatchObject({
      response: { code: 'STUDENT.NOT_ENROLLED' },
    });
  });
});
