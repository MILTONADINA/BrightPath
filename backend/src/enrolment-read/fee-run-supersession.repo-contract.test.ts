/**
 * Feature 96 FR-015: which legacy rows a membership hides from a fee run. A
 * membership that begins after the term hides nothing in that term's run, and a
 * legacy row recorded after an end fact is a readmission. Whole fee runs
 * (capture and issue) on the whole migration chain.
 */
import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import {
  captureBatch,
  processPendingChunk,
} from '../finance-collection/obligations/finance-obligation-batch-write.helper';
import { FinanceObligationPayerSource } from '../finance-collection/obligations/finance-obligation-payer.helper';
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

describe('FR-015 supersession in a fee run', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let school: SeededSchool;
  let versionId = '';
  let userId = '';
  let term2 = '';
  const late = { learner: '', legacy: '' };
  const lateBesideUnplaced = { learner: '', legacy: '' };
  const readmitted = { learner: '', first: '', again: '' };
  const withdrawn = { learner: '' };

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    school = await seedSchool(prisma, await seedTenant(prisma));
    userId = await seedUser(prisma, school.tenantId);
    term2 = (
      await prisma.terms.create({
        data: {
          tenant_id: school.tenantId,
          academic_year_id: school.yearId,
          name: 'Term 2',
          number: 2,
          start_date: new Date('2026-05-01T00:00:00Z'),
          end_date: new Date('2026-08-31T00:00:00Z'),
        },
      })
    ).id;
    const linked = await seedCohort(prisma, school);
    const unlinked = await seedCohort(prisma, school);
    await publishLink(prisma, school, linked);
    versionId = await seedFeeVersion(prisma, school);

    const join = (learner: string, cohort: string, from?: string) =>
      seedMembership(prisma, school, learner, cohort, from);
    const legacyLearner = async () => {
      const learner = await seedStudent(prisma, school);
      return { learner, legacy: await seedLegacy(prisma, school, learner) };
    };
    Object.assign(late, await legacyLearner());
    await join(late.learner, linked, '2026-05-04');
    Object.assign(lateBesideUnplaced, await legacyLearner());
    await join(lateBesideUnplaced.learner, unlinked);
    await join(lateBesideUnplaced.learner, linked, '2026-05-04');

    const gone = await legacyLearner();
    withdrawn.learner = gone.learner;
    await end(await join(withdrawn.learner, linked));
    const back = await legacyLearner();
    readmitted.learner = back.learner;
    readmitted.first = back.legacy;
    await end(await join(readmitted.learner, linked));
    // The school enrols the learner again, after the end was recorded. One live
    // row per section and year, so the new row is in a second section.
    const west = await prisma.class_sections.create({
      data: {
        tenant_id: school.tenantId,
        class_id: school.classId,
        name: 'West',
      },
    });
    readmitted.again = await seedLegacy(
      prisma,
      { ...school, termId: term2, sectionId: west.id },
      readmitted.learner,
    );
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

  /** Capture and issue one run; its lines by learner. */
  async function run(termId?: string) {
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
        fee_policy_version_id: versionId,
        intent_id: randomUUID(),
        ...(termId ? { term_id: termId } : {}),
      },
    );
    await processPendingChunk(prisma, actor, batch);
    const items = await prisma.finance_obligation_batch_items.findMany({
      where: { batch_id: batch.id },
    });
    return new Map(
      items.map((i) => [
        i.student_id,
        { enrolment: i.enrollment_id, outcome: i.outcome },
      ]),
    );
  }

  const issued = (enrolment: string) => ({ enrolment, outcome: 'issued' });

  describe('a term 1 run', () => {
    let lines: Awaited<ReturnType<typeof run>>;

    beforeAll(async () => {
      lines = await run(school.termId);
    });

    it('F1 bills the legacy row of a learner whose membership begins after the term', () => {
      expect(lines.get(late.learner)).toEqual(issued(late.legacy));
    });

    it('F1 a later placed membership does not hide the row beside an earlier unplaced one', () => {
      expect(lines.get(lateBesideUnplaced.learner)).toEqual(
        issued(lateBesideUnplaced.legacy),
      );
    });

    it('F2 rows recorded before an end fact stay superseded', () => {
      expect(lines.has(withdrawn.learner)).toBe(false);
      expect(lines.has(readmitted.learner)).toBe(false);
    });
  });

  it('F2 the term run of a readmission bills the row recorded after the end fact', async () => {
    const lines = await run(term2);
    expect(lines.get(readmitted.learner)).toEqual(issued(readmitted.again));
    expect(lines.has(withdrawn.learner)).toBe(false);
  });

  it('F2 a year run bills a readmitted learner once, from the new row', async () => {
    const lines = await run();
    expect(lines.get(readmitted.learner)).toEqual(issued(readmitted.again));
    expect(lines.has(withdrawn.learner)).toBe(false);
  });

  it('F2 the current enrolments of a readmitted learner are the new row only', async () => {
    const out = await listCurrentEnrolments(prisma, {
      tenantId: school.tenantId,
      organizationId: school.schoolId,
      learnerId: readmitted.learner,
    });
    expect(out.data).toMatchObject([
      { source: 'legacy', enrolmentId: readmitted.again },
    ]);
  });
});
