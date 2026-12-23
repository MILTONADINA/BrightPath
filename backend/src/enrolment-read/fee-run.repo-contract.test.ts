/**
 * Feature 96 FR-016 (AC6): a whole fee run (capture and issue) on the whole
 * migration chain. Each learner is billed once, whichever store holds them.
 */
import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import {
  captureBatch,
  processPendingChunk,
} from '../finance-collection/obligations/finance-obligation-batch-write.helper';
import { FinanceObligationPayerSource } from '../finance-collection/obligations/finance-obligation-payer.helper';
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

describe('FR-016 fee obligations', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let school: SeededSchool;
  let versionId = '';
  let userId = '';
  const learners = {
    member: '',
    legacy: '',
    both: '',
    twoCohorts: '',
    unplaced: '',
    ended: '',
    lateJoiner: '',
  };
  const memberships: Record<string, string> = {};

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    school = await seedSchool(prisma, await seedTenant(prisma));
    userId = await seedUser(prisma, school.tenantId);
    const linked = await seedCohort(prisma, school);
    const second = await seedCohort(prisma, school);
    const unlinked = await seedCohort(prisma, school);
    await publishLink(prisma, school, linked);
    await publishLink(prisma, school, second);
    versionId = await seedFeeVersion(prisma, school);
    for (const key of [
      'member',
      'legacy',
      'both',
      'twoCohorts',
      'unplaced',
      'ended',
      'lateJoiner',
    ] as const) {
      learners[key] = await seedStudent(prisma, school);
    }
    const join = async (
      key: keyof typeof learners,
      cohort = linked,
      from?: string,
    ) => {
      memberships[key] = await seedMembership(
        prisma,
        school,
        learners[key],
        cohort,
        from,
      );
    };
    await join('member');
    await seedLegacy(prisma, school, learners.legacy);
    await seedLegacy(prisma, school, learners.both);
    await join('both');
    await join('twoCohorts');
    await seedMembership(prisma, school, learners.twoCohorts, second);
    // Also holds a legacy row, billed until the cohort is linked.
    await seedLegacy(prisma, school, learners.unplaced);
    await join('unplaced', unlinked);
    await seedLegacy(prisma, school, learners.ended);
    await join('ended');
    await end(memberships.ended);
    await join('lateJoiner', linked, '2026-09-01');
  }, 600_000);

  afterAll(async () => {
    await db.stop();
  });

  function end(membershipId: string) {
    return prisma.enrolment_membership_ends.create({
      data: {
        tenant_id: school.tenantId,
        organization_id: school.schoolId,
        membership_id: membershipId,
        ended_on: new Date('2026-03-01T00:00:00Z'),
        effective_at: new Date('2026-03-01T06:00:00Z'),
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
        request_digest: 'e'.repeat(64),
        actor_id: randomUUID(),
      },
    });
  }

  const actor = () => ({
    tenantId: school.tenantId,
    scope: { tenantWide: false, organizationIds: [school.schoolId] },
    actorId: userId,
  });
  const capture = (termId?: string) =>
    captureBatch(prisma, new FinanceObligationPayerSource(), actor(), {
      fee_policy_version_id: versionId,
      intent_id: randomUUID(),
      ...(termId ? { term_id: termId } : {}),
    });
  const items = (batchId: string) =>
    prisma.finance_obligation_batch_items.findMany({
      where: { batch_id: batchId },
      orderBy: { student_id: 'asc' },
    });
  const students = (rows: { student_id: string }[]) =>
    rows.map((r) => r.student_id).sort();

  it('AC6 a term run takes members of the term, not a later joiner', async () => {
    const batch = await capture(school.termId);
    expect(students(await items(batch.id))).toEqual(
      [
        learners.member,
        learners.legacy,
        learners.both,
        learners.twoCohorts,
        learners.unplaced,
        learners.ended,
      ].sort(),
    );
  });

  const WITHDRAWN = 'withdrawn_membership_old_row_enrolled';

  it('AC6 every learner of the section is billed exactly once, at the version amount', async () => {
    const billed = [
      learners.member,
      learners.legacy,
      learners.both,
      learners.twoCohorts,
      learners.lateJoiner,
      learners.unplaced,
    ].sort();
    const batch = await capture();
    const captured = await items(batch.id);
    const listed = [...billed, learners.ended].sort();
    expect(students(captured)).toEqual(listed);
    expect(
      captured.find((i) => i.student_id === learners.both)?.enrollment_id,
    ).toBe(memberships.both);
    await processPendingChunk(prisma, actor(), batch);
    // AC10: the withdrawn membership wins over the enrolled legacy row, visibly.
    expect(
      (await items(batch.id)).map((i) => [i.outcome, i.refusal_reason]),
    ).toEqual(
      listed.map((id) =>
        id === learners.ended ? ['refused', WITHDRAWN] : ['issued', null],
      ),
    );
    await expect(
      prisma.student_enrollments.findFirst({
        where: { student_id: learners.ended },
      }),
    ).resolves.toMatchObject({ status: 'enrolled' });
    const invoices = await prisma.invoices.findMany({
      where: { tenant_id: school.tenantId },
    });
    expect(students(invoices)).toEqual(billed);
    expect(new Set(invoices.map((i) => i.total_amount.toFixed(2)))).toEqual(
      new Set(['1500.00']),
    );
    const again = await capture();
    await processPendingChunk(prisma, actor(), again);
    expect((await items(again.id)).map((i) => i.refusal_reason)).toEqual(
      listed.map((id) =>
        id === learners.ended ? WITHDRAWN : 'existing_obligation',
      ),
    );
    await expect(
      prisma.invoices.count({ where: { tenant_id: school.tenantId } }),
    ).resolves.toBe(billed.length);
  });

  it('AC6 a membership ended between capture and issue is refused as stale', async () => {
    const version = await seedFeeVersion(prisma, school);
    versionId = version;
    const batch = await capture();
    await end(memberships.member);
    await end(memberships.both);
    await processPendingChunk(prisma, actor(), batch);
    const after = new Map(
      (await items(batch.id)).map((i) => [i.student_id, i]),
    );
    // No legacy row: nothing says the learner is still enrolled.
    expect(after.get(learners.member)).toMatchObject({
      outcome: 'refused',
      refusal_reason: 'stale_enrollment',
    });
    // AC10: withdrawn between capture and issue, legacy row still enrolled.
    expect(after.get(learners.both)).toMatchObject({
      outcome: 'refused',
      refusal_reason: WITHDRAWN,
    });
  });
});
