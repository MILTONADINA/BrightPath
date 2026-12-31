/**
 * Feature 96 FR-014 / FR-016 (AC4): the existing withdrawal operation on the
 * whole migration chain, for a membership learner, a learner with both and a
 * learner with only a legacy row.
 */
import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EnrolmentExitService } from '../enrollments/enrolment-exit.service';
import { listCurrentEnrolments } from './current-enrolments.helper';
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

describe('FR-016 withdrawal', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let school: SeededSchool;
  let sibling: SeededSchool;
  let cohort: string;
  let userId = '';

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    const tenant = await seedTenant(prisma);
    school = await seedSchool(prisma, tenant);
    sibling = await seedSchool(prisma, tenant);
    userId = await seedUser(prisma, tenant);
    cohort = await seedCohort(prisma, school);
    await publishLink(prisma, school, cohort);
    granted.push(school.schoolId, sibling.schoolId);
  }, 600_000);

  afterAll(async () => {
    await db.stop();
  });

  const service = () =>
    new EnrolmentExitService(prisma, new AuditService(prisma));
  const actor = () => ({
    tenantId: school.tenantId,
    actorId: userId,
    scope: { tenantWide: false, organizationIds: [] },
  });
  const dto = () => ({
    effective_at: '2026-03-02T09:00:00.000Z',
    reason_code: 'VOLUNTARY' as const,
    intent_id: randomUUID(),
  });
  const current = async (learnerId: string) =>
    (
      await listCurrentEnrolments(prisma, {
        tenantId: school.tenantId,
        organizationId: school.schoolId,
        learnerId,
      })
    ).data;

  it('AC4 a membership learner is withdrawn by an appended end fact and leaves the helper', async () => {
    const learner = await seedStudent(prisma, school);
    const membershipId = await seedMembership(prisma, school, learner, cohort);
    const before = await prisma.enrolment_memberships.findUnique({
      where: { id: membershipId },
    });
    const request = dto();
    const who = actor();
    const view = await service().withdraw(who, membershipId, request);
    expect(view).toMatchObject({
      enrolment_id: membershipId,
      closed_memberships: [
        { membership_kind: 'enrolment', membership_id: membershipId },
      ],
    });
    await expect(current(learner)).resolves.toEqual([]);
    await expect(
      prisma.enrolment_membership_ends.findFirst({
        where: { membership_id: membershipId },
      }),
    ).resolves.toMatchObject({
      organization_id: school.schoolId,
      intent_id: request.intent_id,
    });
    await expect(
      prisma.enrolment_memberships.findUnique({ where: { id: membershipId } }),
    ).resolves.toEqual(before);
    await expect(
      service().withdraw(who, membershipId, request),
    ).resolves.toEqual(view);
    // The read route derives the scope from the request, not from a grant.
    const reader = {
      ...who,
      scope: { tenantWide: false, organizationIds: [school.schoolId] },
    };
    await expect(service().read(reader, membershipId)).resolves.toEqual(view);
    await expect(
      service().withdraw(who, membershipId, {
        ...request,
        reason_text: 'changed',
      }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    await expect(
      service().withdraw(who, membershipId, dto()),
    ).rejects.toMatchObject({ code: 'ENROLMENT.EXIT.NOT_ACTIVE' });
  });

  it('AC4 the end day is the tenant-local day of effective_at', async () => {
    const learner = await seedStudent(prisma, school);
    const membershipId = await seedMembership(prisma, school, learner, cohort);
    // 00:30 on 2 March in Africa/Nairobi, still 1 March in UTC.
    await service().withdraw(actor(), membershipId, {
      ...dto(),
      effective_at: '2026-03-01T21:30:00.000Z',
    });
    const end = await prisma.enrolment_membership_ends.findFirst({
      where: { membership_id: membershipId },
    });
    expect(end?.ended_on.toISOString().slice(0, 10)).toBe('2026-03-02');
  });

  it('AC4 a caller of another school gets the same not-found for a membership', async () => {
    const learner = await seedStudent(prisma, school);
    const membershipId = await seedMembership(prisma, school, learner, cohort);
    granted.splice(0, granted.length, sibling.schoolId);
    await expect(
      service().withdraw(actor(), membershipId, dto()),
    ).rejects.toMatchObject({
      response: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' },
    });
    granted.splice(0, granted.length, school.schoolId, sibling.schoolId);
    await expect(current(learner)).resolves.toHaveLength(1);
  });

  it('AC4 withdrawing the legacy row of a learner with both also ends the membership', async () => {
    const learner = await seedStudent(prisma, school);
    const legacyId = await seedLegacy(prisma, school, learner);
    const membershipId = await seedMembership(prisma, school, learner, cohort);
    const view = await service().withdraw(actor(), legacyId, dto());
    expect(view.closed_memberships.map((m) => m.membership_id).sort()).toEqual(
      [legacyId, membershipId].sort(),
    );
    await expect(current(learner)).resolves.toEqual([]);
    await expect(
      prisma.enrolment_membership_ends.count({
        where: { membership_id: membershipId },
      }),
    ).resolves.toBe(1);
  });

  it('AC4 a learner with only a legacy row is withdrawn as before, with no end fact', async () => {
    const learner = await seedStudent(prisma, school);
    const legacyId = await seedLegacy(prisma, school, learner);
    const ends = await prisma.enrolment_membership_ends.count();
    const view = await service().withdraw(actor(), legacyId, dto());
    expect(view.closed_memberships).toMatchObject([
      { membership_kind: 'enrolment', membership_id: legacyId },
    ]);
    await expect(prisma.enrolment_membership_ends.count()).resolves.toBe(ends);
    await expect(
      prisma.student_enrollments.findUnique({ where: { id: legacyId } }),
    ).resolves.toMatchObject({ status: 'withdrawn' });
  });
});
