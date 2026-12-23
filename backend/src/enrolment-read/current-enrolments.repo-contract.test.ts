/**
 * Feature 96 FR-015 (AC2, AC3): the current-enrolments helper on the whole
 * migration chain, for two tenants with two schools each.
 */
import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { listCurrentEnrolments } from './current-enrolments.helper';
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

interface Fixture {
  school: SeededSchool;
  linked: string;
  unlinked: string;
  member: string;
  membershipId: string;
  legacy: string;
  legacyId: string;
  both: string;
  bothMembershipId: string;
  unplaced: string;
  ended: string;
}

describe('FR-015 current enrolments', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  const schools: Fixture[] = [];

  async function fill(tenantId: string): Promise<Fixture> {
    const school = await seedSchool(prisma, tenantId);
    const linked = await seedCohort(prisma, school);
    const unlinked = await seedCohort(prisma, school);
    await publishLink(prisma, school, linked);
    const [member, legacy, both, unplaced, ended] = await Promise.all(
      [1, 2, 3, 4, 5].map(() => seedStudent(prisma, school)),
    );
    const membershipId = await seedMembership(prisma, school, member, linked);
    const legacyId = await seedLegacy(prisma, school, legacy);
    await seedLegacy(prisma, school, both);
    const bothMembershipId = await seedMembership(prisma, school, both, linked);
    // Also holds a legacy row: the unlinked membership still supersedes it.
    await seedLegacy(prisma, school, unplaced);
    await seedMembership(prisma, school, unplaced, unlinked);
    await seedLegacy(prisma, school, ended);
    const endedId = await seedMembership(prisma, school, ended, linked);
    await prisma.enrolment_membership_ends.create({
      data: {
        tenant_id: school.tenantId,
        organization_id: school.schoolId,
        membership_id: endedId,
        ended_on: new Date('2026-03-01T00:00:00Z'),
        effective_at: new Date('2026-03-01T06:00:00Z'),
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
        request_digest: 'c'.repeat(64),
        actor_id: randomUUID(),
      },
    });
    return {
      school,
      linked,
      unlinked,
      member,
      membershipId,
      legacy,
      legacyId,
      both,
      bothMembershipId,
      unplaced,
      ended,
    };
  }

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    for (const tenant of [await seedTenant(prisma), await seedTenant(prisma)]) {
      schools.push(await fill(tenant), await fill(tenant));
    }
  }, 600_000);

  afterAll(async () => {
    await db.stop();
  });

  const scope = (f: Fixture) => ({
    tenantId: f.school.tenantId,
    organizationId: f.school.schoolId,
  });
  const learners = (rows: { learnerId: string }[]) =>
    rows.map((r) => r.learnerId).sort();

  it('AC2 a learner with a membership is returned from the membership, placed by the link', async () => {
    const f = schools[0];
    const out = await listCurrentEnrolments(prisma, {
      ...scope(f),
      learnerId: f.member,
    });
    expect(out.data).toEqual([
      {
        source: 'membership',
        enrolmentId: f.membershipId,
        learnerId: f.member,
        academicYearId: f.school.yearId,
        classSectionId: f.school.sectionId,
        gradeLevelId: f.school.gradeLevelId,
      },
    ]);
  });

  it('AC2 a learner with no membership is returned from the stored legacy row', async () => {
    const f = schools[0];
    const out = await listCurrentEnrolments(prisma, {
      ...scope(f),
      learnerId: f.legacy,
    });
    expect(out.data).toMatchObject([
      { source: 'legacy', enrolmentId: f.legacyId },
    ]);
  });

  it('AC2 a learner with both is returned once, from the membership', async () => {
    const f = schools[0];
    const out = await listCurrentEnrolments(prisma, {
      ...scope(f),
      learnerId: f.both,
    });
    expect(out.data).toMatchObject([
      { source: 'membership', enrolmentId: f.bothMembershipId },
    ]);
  });

  it('AC2 an unlinked cohort places nobody and says so', async () => {
    const f = schools[0];
    const out = await listCurrentEnrolments(prisma, {
      ...scope(f),
      learnerId: f.unplaced,
    });
    expect(out.data).toEqual([]);
    expect(out.unplaced).toMatchObject([
      { learnerId: f.unplaced, cohortVersionId: f.unlinked },
    ]);
  });

  it('AC2 an ended membership leaves the result and still supersedes the legacy row of its year', async () => {
    const f = schools[0];
    const out = await listCurrentEnrolments(prisma, {
      ...scope(f),
      learnerId: f.ended,
    });
    expect(out.data).toEqual([]);
    expect(out.unplaced).toEqual([]);
  });

  it('AC2 section and school lists are paged and contain each learner once', async () => {
    const f = schools[0];
    const section = await listCurrentEnrolments(prisma, {
      ...scope(f),
      classSectionId: f.school.sectionId,
    });
    expect(learners(section.data)).toEqual([f.member, f.legacy, f.both].sort());
    const first = await listCurrentEnrolments(prisma, {
      ...scope(f),
      limit: 2,
    });
    const second = await listCurrentEnrolments(prisma, {
      ...scope(f),
      limit: 2,
      page: 2,
    });
    expect(first.meta).toMatchObject({ total: 3, hasMore: true });
    expect(second.meta).toMatchObject({ total: 3, hasMore: false });
    expect(learners([...first.data, ...second.data])).toEqual(
      learners(section.data),
    );
  });

  it('AC3 another school or tenant never sees a learner, a section or an unplaced member', async () => {
    const [a, sibling, foreign] = [schools[0], schools[1], schools[2]];
    const everyoneOfA = [
      a.member,
      a.legacy,
      a.both,
      a.unplaced,
      a.ended,
    ].sort();
    const wrongScopes = [
      { tenantId: a.school.tenantId, organizationId: sibling.school.schoolId },
      { tenantId: a.school.tenantId, organizationId: foreign.school.schoolId },
      { tenantId: foreign.school.tenantId, organizationId: a.school.schoolId },
    ];
    for (const wrong of wrongScopes) {
      for (const learnerId of everyoneOfA) {
        const out = await listCurrentEnrolments(prisma, {
          ...wrong,
          learnerId,
        });
        expect(out.data).toEqual([]);
        expect(out.unplaced).toEqual([]);
      }
      const section = await listCurrentEnrolments(prisma, {
        ...wrong,
        classSectionId: a.school.sectionId,
      });
      expect(section.data).toEqual([]);
    }
    const whole = await listCurrentEnrolments(prisma, scope(sibling));
    expect(learners(whole.data)).toEqual(
      [sibling.member, sibling.legacy, sibling.both].sort(),
    );
    expect(learners(whole.unplaced)).toEqual([sibling.unplaced]);
  });
});
