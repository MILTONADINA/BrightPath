/**
 * Feature 96 FR-023 on real PostgreSQL, two connections: a placement and a
 * legacy writer of one learner and year, in both orders, through the real
 * writers and their real transaction wrappers. A third connection holds the
 * learner-year lock, so both writers have begun (and a SERIALIZABLE one has
 * taken its snapshot) before either may commit.
 *
 * It must show (ledger BM-145): placement first, every legacy writer is refused
 * (409) and writes nothing; legacy writer first, both succeed and the learner is
 * billed once, from the membership; of two placements of one year one is made;
 * a retried placement returns its first result; overlapping bulk runs do not
 * deadlock and enrol each learner once.
 *
 * Needs BP_ENROLMENT_RACE_POSTGRES_URL: an empty database on a local server
 * with no earlier replay of the chain (its roles are cluster-wide), named
 * brightpath_enrolment_race_*. Without it no race case registers: PGlite runs
 * one connection, so it cannot show a race.
 */
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { Client } from 'pg';
import { AuditService } from '../audit/audit.service';
import { EnrolmentCreateService } from '../enrolment-create/enrolment-create.service';
import { EnrolmentPolicyService } from '../enrolment-create/enrolment-policy.service';
import {
  publishLink,
  seedCohort,
  seedLegacy,
  seedSchool,
  seedStudent,
  seedTenant,
  seedUser,
} from '../enrolment-read/enrolment-read-db.spec-helper';
import { feeRoster } from '../enrolment-read/fee-roster.helper';
import { excludingSuperseded } from '../enrolment-read/superseded.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { StudentsEnrollOpsService } from '../students/students-enroll-ops.service';
import { bulkEnrollRows } from './enrollment-bulk-enroll.helper';
import { insertEnrollmentWithCapacity } from './enrollment-capacity-guard';
import { EnrollmentsBulkService } from './enrollments-bulk.service';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { EnrollmentsPromotionsService } from './enrollments-promotions.service';
import { EnrollmentsQueryService } from './enrollments-query.service';

const VARIABLE = 'BP_ENROLMENT_RACE_POSTGRES_URL';
const REPO = join(__dirname, '../../..');

function ownedDatabaseUrl(): string {
  const raw = process.env[VARIABLE];
  if (!raw) throw new Error(`${VARIABLE} is required`);
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_enrolment_race_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error('The enrolment race proof requires its own local database');
  }
  return raw;
}

if (!process.env[VARIABLE]) {
  describe('enrolment race PostgreSQL harness admission', () => {
    it('race cases not run: no real PostgreSQL (BP_ENROLMENT_RACE_POSTGRES_URL is unset)', () => {
      expect(ownedDatabaseUrl).toThrow(`${VARIABLE} is required`);
    });
  });
}

// INV-VERIFY-014: behavioural cases register only against a real database; the
// owning runner floors their count so a skip can never read as a pass.
const describePg = process.env[VARIABLE]
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

type Outcome = PromiseSettledResult<unknown>;
const settle = (work: Promise<unknown>): Promise<Outcome> =>
  Promise.allSettled([work]).then(([outcome]) => outcome);
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

describePg(
  'BP-ENROLMENT-CREATE-001 FR-023 two writers of one learner-year',
  () => {
    let prisma: PrismaService;
    let gate: Client;
    let probe: Client;
    let audit: AuditService;

    beforeAll(async () => {
      const url = ownedDatabaseUrl();
      await promisify(execFile)(
        process.execPath,
        [join(__dirname, '../enrolment-read/testing/chain-postgres.apply.mjs')],
        {
          env: {
            ...process.env,
            TARGET_URL: url,
            MIGRATIONS_DIR: join(REPO, 'supabase/migrations'),
            PGLITE_REPLAY_MODULE: join(
              REPO,
              'scripts/lib/pglite-whole-chain-replay.mjs',
            ),
          },
        },
      );
      process.env.DATABASE_URL = url;
      process.env.PG_POOL_MAX = '8';
      prisma = new PrismaService();
      await prisma.$connect();
      audit = new AuditService(prisma);
      gate = new Client({ connectionString: url });
      probe = new Client({ connectionString: url });
      await gate.connect();
      await probe.connect();
    }, 600_000);

    afterAll(async () => {
      await gate?.end();
      await probe?.end();
      await prisma?.$disconnect();
    });

    async function world() {
      const tenant = await seedTenant(prisma);
      const s = await seedSchool(prisma, tenant);
      // The seeded year has fixed dates; placing needs one that has not ended.
      await prisma.academic_years.update({
        where: { id: s.yearId },
        data: { end_date: new Date(Date.now() + 365 * 86_400_000) },
      });
      await prisma.class_sections.update({
        where: { id: s.sectionId },
        data: { grade_level_id: s.gradeLevelId, academic_year_id: s.yearId },
      });
      const west = await prisma.class_sections.create({
        data: {
          tenant_id: tenant,
          class_id: s.classId,
          name: 'West',
          grade_level_id: s.gradeLevelId,
          academic_year_id: s.yearId,
        },
        select: { id: true },
      });
      const cohort = await seedCohort(prisma, s);
      await publishLink(prisma, s, cohort);
      const actorId = await seedUser(prisma, tenant);
      await prisma.profiles.upsert({
        where: { id: actorId },
        create: {
          id: actorId,
          tenant_id: tenant,
          email: `${actorId}@example.test`,
        },
        update: { tenant_id: tenant },
      });
      await prisma.access_grants.create({
        data: {
          tenant_id: tenant,
          scope_kind: 'SCHOOL',
          organization_id: s.schoolId,
          principal_id: actorId,
          operations: ['BP-ENROLMENT-CREATE-001'],
          role: 'school_administrator',
          status: 'ACTIVE',
          effective_from: new Date(Date.now() - 86_400_000),
          granted_by: randomUUID(),
          intent_id: randomUUID(),
          request_digest: 'a'.repeat(64),
          grant_key: `${actorId}${s.schoolId}`.replace(/-/g, ''),
        },
      });
      // The database takes a policy only through draft and publish.
      const policies = new EnrolmentPolicyService(prisma, audit);
      const draft = await policies.draft(tenant, actorId, {
        organization_id: s.schoolId,
        prerequisite_kinds: ['EXISTING_LEARNER'],
        intent_id: randomUUID(),
      });
      await policies.publish(tenant, actorId, draft.id, {
        organization_id: s.schoolId,
        intent_id: randomUUID(),
      });
      return { s, cohort, actorId, west: west.id };
    }
    type World = Awaited<ReturnType<typeof world>>;

    async function learnerOf(w: World) {
      const id = await seedStudent(prisma, w.s);
      const profileId = await seedUser(prisma, w.s.tenantId);
      await prisma.profiles.upsert({
        where: { id: profileId },
        create: {
          id: profileId,
          tenant_id: w.s.tenantId,
          email: `${profileId}@example.test`,
        },
        update: { tenant_id: w.s.tenantId },
      });
      await prisma.students.update({
        where: { id },
        data: { current_status: 'active', profile_id: profileId },
      });
      return { id, profileId };
    }
    type Learner = Awaited<ReturnType<typeof learnerOf>>;

    const rowFor = (w: World, learnerId: string) => ({
      student_id: learnerId,
      class_section_id: w.s.sectionId,
      grade_level_id: w.s.gradeLevelId,
      academic_year_id: w.s.yearId,
      tenant_id: w.s.tenantId,
    });

    /** A membership create request, its prerequisite authorized beforehand. */
    async function placement(w: World, learnerId: string, cohortId = w.cohort) {
      const prerequisite = await prisma.enrolment_prerequisite_records.create({
        data: {
          tenant_id: w.s.tenantId,
          organization_id: w.s.schoolId,
          learner_id: learnerId,
          prerequisite_kind: 'EXISTING_LEARNER',
          authorized_by: randomUUID(),
        },
        select: { id: true },
      });
      const dto = {
        organization_id: w.s.schoolId,
        learner_id: learnerId,
        cohort_version_id: cohortId,
        effective_from: '2026-01-05',
        prerequisite_record_id: prerequisite.id,
        intent_id: randomUUID(),
      };
      return () =>
        new EnrolmentCreateService(prisma).create(w.s.tenantId, w.actorId, dto);
    }

    /** The text `lockLearnerYears` hashes; a drift leaves no writer waiting. */
    const keyOf = (w: World, learnerId: string) =>
      `enrolment-learner-year:${w.s.tenantId}:${learnerId}:${w.s.yearId}`.toLowerCase();

    async function hold(keys: string[]) {
      await gate.query('BEGIN');
      for (const key of keys)
        await gate.query(
          'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
          [key],
        );
    }
    async function waiting(count: number) {
      for (let attempt = 0; attempt < 400; attempt += 1) {
        const found = await probe.query<{ n: number }>(
          `SELECT count(*)::int AS n FROM pg_locks
          WHERE locktype = 'advisory' AND NOT granted
            AND database = (SELECT oid FROM pg_database
                             WHERE datname = current_database())`,
        );
        if (found.rows[0].n >= count) return;
        await sleep(25);
      }
      throw new Error(`fewer than ${count} writers ever waited for the lock`);
    }
    /** Both writers start, in this order, before the held keys are released. */
    async function race(
      keys: string[],
      first: () => Promise<unknown>,
      second: () => Promise<unknown>,
    ): Promise<[Outcome, Outcome]> {
      await hold(keys);
      const one = settle(first());
      let two: Promise<Outcome> | undefined;
      try {
        await waiting(1);
        two = settle(second());
        await waiting(2);
      } finally {
        await gate.query('COMMIT');
      }
      return [await one, await two];
    }

    const oldRows = (learnerId: string) =>
      prisma.student_enrollments.findMany({
        where: { student_id: learnerId },
        select: { id: true, status: true, class_section_id: true },
        orderBy: { id: 'asc' },
        take: 10,
      });

    /** Who a fee run of the year would bill for this learner. */
    async function billed(w: World, learnerId: string) {
      const roster = await feeRoster(
        prisma,
        {
          tenantId: w.s.tenantId,
          organizationId: w.s.schoolId,
          academicYearId: w.s.yearId,
          gradeLevelId: null,
          termId: null,
        },
        [learnerId],
      );
      const legacy = await prisma.student_enrollments.findMany({
        where: excludingSuperseded(
          {
            tenant_id: w.s.tenantId,
            student_id: learnerId,
            academic_year_id: w.s.yearId,
            status: { in: ENROLLED_STATUSES },
            deleted_at: null,
          },
          roster.superseded,
        ),
        select: { student_id: true },
        take: 10,
      });
      return {
        placed: roster.placed.map((m) => m.learnerId),
        stored: legacy.map((row) => row.student_id),
      };
    }

    interface Writer {
      name: string;
      /** Whether the learner already has an old enrolled row. */
      hasRow: boolean;
      run(w: World, learner: Learner, row: string): Promise<unknown>;
    }
    const mutations = () =>
      new EnrollmentsMutationsService(
        prisma,
        audit,
        new EnrollmentsQueryService(prisma),
      );
    const writers: Writer[] = [
      {
        name: 'single legacy create',
        hasRow: false,
        run: (w, l) =>
          insertEnrollmentWithCapacity(
            prisma,
            rowFor(w, l.id),
            audit,
            w.actorId,
          ),
      },
      {
        name: 'bulk enrolment by rows',
        hasRow: false,
        run: (w, l) => bulkEnrollRows(prisma, [rowFor(w, l.id)]),
      },
      {
        name: 'bulk enrolment by learners',
        hasRow: false,
        run: (w, l) =>
          new EnrollmentsBulkService(prisma, audit).bulkEnrollStudents(
            [l.id],
            w.s.sectionId,
            w.s.gradeLevelId,
            w.s.yearId,
            w.s.tenantId,
          ),
      },
      {
        name: 'class assignment',
        hasRow: false,
        run: (w, l) =>
          new StudentsEnrollOpsService(prisma, {} as never).assignToClass(
            l.profileId,
            w.s.classId,
            w.actorId,
            { tenantWide: true, organizationIds: [] },
          ),
      },
      {
        name: 'transfer',
        hasRow: true,
        run: (w, _l, row) =>
          mutations().transfer(
            w.s.tenantId,
            row,
            w.west,
            w.s.gradeLevelId,
            w.actorId,
          ),
      },
      {
        name: 'withdraw',
        hasRow: true,
        run: (w, _l, row) =>
          mutations().withdraw(w.s.tenantId, row, 'left', w.actorId),
      },
      {
        name: 'complete',
        hasRow: true,
        run: (w, _l, row) => mutations().complete(w.s.tenantId, row, w.actorId),
      },
      {
        name: 'batch withdrawal',
        hasRow: true,
        run: (w, _l, row) =>
          new EnrollmentsBulkService(prisma, audit).batchWithdraw(
            w.s.tenantId,
            [row],
            'left',
            w.actorId,
          ),
      },
      {
        name: 'batch promotion',
        hasRow: true,
        run: (w, _l, row) =>
          new EnrollmentsPromotionsService(prisma, audit).batchPromote(
            w.s.tenantId,
            [row],
            w.west,
            w.s.gradeLevelId,
            w.s.yearId,
            w.actorId,
            w.s.yearId,
          ),
      },
    ];

    /** A refusal is a 409; anything else (a raw 40001 or 40P01) is a defect. */
    const expectAnswered = (outcome: Outcome) => {
      if (outcome.status === 'rejected')
        expect(outcome.reason).toMatchObject({ status: 409 });
    };

    it.each(writers)(
      'placement first, then $name: the legacy writer is refused and writes nothing',
      async (writer) => {
        const w = await world();
        const learner = await learnerOf(w);
        const row = writer.hasRow
          ? await seedLegacy(prisma, w.s, learner.id)
          : '';
        const before = await oldRows(learner.id);
        const place = await placement(w, learner.id);

        const [placedOutcome, legacy] = await race(
          [keyOf(w, learner.id)],
          place,
          () => writer.run(w, learner, row),
        );

        expect(placedOutcome.status).toBe('fulfilled');
        expectAnswered(legacy);
        await expect(oldRows(learner.id)).resolves.toEqual(before);
        await expect(billed(w, learner.id)).resolves.toEqual({
          placed: [learner.id],
          stored: [],
        });
      },
      60_000,
    );

    it.each(writers)(
      '$name first, then placement: both succeed and the learner is billed once, from the membership',
      async (writer) => {
        const w = await world();
        const learner = await learnerOf(w);
        const row = writer.hasRow
          ? await seedLegacy(prisma, w.s, learner.id)
          : '';
        const before = await oldRows(learner.id);
        const place = await placement(w, learner.id);

        const [legacy, placedOutcome] = await race(
          [keyOf(w, learner.id)],
          () => writer.run(w, learner, row),
          place,
        );

        expect(legacy.status).toBe('fulfilled');
        expect(placedOutcome.status).toBe('fulfilled');
        // The legacy writer did act: otherwise this order proves nothing.
        await expect(oldRows(learner.id)).resolves.not.toEqual(before);
        await expect(billed(w, learner.id)).resolves.toEqual({
          placed: [learner.id],
          stored: [],
        });
      },
      60_000,
    );

    it('two placements of one learner into two cohorts of the year: one is made, one refused', async () => {
      const w = await world();
      const learner = await learnerOf(w);
      const second = await seedCohort(prisma, w.s);
      await publishLink(prisma, w.s, second);
      const one = await placement(w, learner.id);
      const two = await placement(w, learner.id, second);

      const [first, last] = await race([keyOf(w, learner.id)], one, two);

      expect(first.status).toBe('fulfilled');
      expect(last).toMatchObject({
        status: 'rejected',
        reason: { response: { code: 'ENROLMENT_DUPLICATE_ACTIVE' } },
      });
      await expect(
        prisma.enrolment_memberships.count({
          where: { learner_id: learner.id },
        }),
      ).resolves.toBe(1);
    }, 60_000);

    it('a retried placement that lost the race returns the first result', async () => {
      const w = await world();
      const learner = await learnerOf(w);
      const place = await placement(w, learner.id);

      const [first, second] = await race([keyOf(w, learner.id)], place, place);

      expect(first.status).toBe('fulfilled');
      expect(second).toEqual(first);
      await expect(
        prisma.enrolment_memberships.count({
          where: { learner_id: learner.id },
        }),
      ).resolves.toBe(1);
    }, 60_000);

    it('two overlapping bulk runs in opposite order end without a deadlock, each learner enrolled once', async () => {
      const w = await world();
      const a = await learnerOf(w);
      const b = await learnerOf(w);
      const run = (ids: string[]) => () =>
        bulkEnrollRows(
          prisma,
          ids.map((id) => rowFor(w, id)),
        );

      const outcomes = await race(
        [keyOf(w, a.id), keyOf(w, b.id)],
        run([a.id, b.id]),
        run([b.id, a.id]),
      );

      expect(outcomes).toEqual([
        { status: 'fulfilled', value: { count: 2, skipped: 0 } },
        { status: 'fulfilled', value: { count: 0, skipped: 2 } },
      ]);
    }, 60_000);
  },
);
