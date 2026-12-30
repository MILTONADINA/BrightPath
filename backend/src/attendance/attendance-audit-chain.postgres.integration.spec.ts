/** SEC-102 / INV-TRUTH-036: real whole-chain PostgreSQL, independent clients, no doubles. */
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { verifyTenantChain } from '../audit/integrity/audit-chain-verifier.helper';
import { AUDIT_CHAIN_GENESIS_HASH } from '../audit/integrity/audit-fact.types';
import {
  barrier,
  seedEffectFenceFixture,
} from '../tenancy-lifecycle/testing/pg-effect-fence.fixture';
import { runAttendanceSerializableTransaction } from './attendance-serializable-transaction.helper';
import { writeCommit } from './attendance-configured-commit-write.helper';

function ownedFencesUrl(): string {
  const url = process.env.BP_PG_FENCES_URL;
  if (!url) throw new Error('BP_PG_FENCES_URL is required');
  if (!/^bp_job_pg_fences_/.test(new URL(url).pathname.slice(1))) {
    throw new Error(
      'SEC-102 requires the job-owned whole-chain PostgreSQL runner',
    );
  }
  return url;
}

if (!process.env.BP_PG_FENCES_URL) {
  describe('SEC-102 PostgreSQL harness admission', () => {
    it('requires an explicitly supplied runner-owned database, without ambient fallback', () => {
      expect(ownedFencesUrl).toThrow('BP_PG_FENCES_URL is required');
    });
  });
}

// INV-VERIFY-014: behavioural cases register only against a real database; the
// owning runner (scripts/run-pg-effect-fences.mjs --attendance-regression) floors
// their count, so a skip can never read as a pass.
const describePg = process.env.BP_PG_FENCES_URL
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

describePg('SEC-102 concurrent configured register saves', () => {
  let firstDb: PrismaService;
  let secondDb: PrismaService;

  beforeAll(async () => {
    process.env.DATABASE_URL = ownedFencesUrl();
    firstDb = new PrismaService();
    secondDb = new PrismaService();
    await Promise.all([firstDb.$connect(), secondDb.$connect()]);
  });

  afterAll(async () => {
    await Promise.all([firstDb?.$disconnect(), secondDb?.$disconnect()]);
  });

  it.each(['contending appends', 'committed head with stale snapshot'])(
    'both configured registers save exactly once with %s',
    async (schedule) => {
      const { ids } = await seedEffectFenceFixture(firstDb);
      const scope = { tenant_id: ids.tenant, organization_id: ids.school };
      const year = await firstDb.academic_years.create({
        data: {
          tenant_id: ids.tenant,
          name: 'SEC-102',
          status: 'active',
          start_date: new Date('2026-01-01'),
          end_date: new Date('2026-12-31'),
        },
      });
      const level = await firstDb.grade_levels.create({
        data: {
          ...scope,
          name: 'Synthetic level',
          code: 'SEC102',
          level: 1,
          education_level: 'primary',
        },
      });
      const cohort = await firstDb.classes.create({
        data: {
          ...scope,
          name: 'Synthetic register',
          academic_year_id: year.id,
          grade_level_id: level.id,
        },
      });
      const policy = await firstDb.attendance_policy_versions.create({
        data: {
          ...scope,
          version_no: 1,
          status: 'draft',
          configuration: {
            sessions: [{ id: 'morning' }, { id: 'afternoon' }],
            statuses: ['PRESENT'],
          },
        },
      });
      await firstDb.$executeRaw`SELECT public.attendance_policy_publish(${ids.tenant}::uuid, ${ids.school}::uuid, ${policy.id}::uuid, ${ids.actor}::uuid, ${randomUUID()}::uuid)`;
      const sessions = [];
      for (const configuredSession of ['morning', 'afternoon']) {
        const session = await firstDb.attendance_sessions.create({
          data: {
            ...scope,
            cohort_id: cohort.id,
            session_date: new Date('2026-12-01'),
            configured_session_id: configuredSession,
            policy_version_id: policy.id,
            opened_by: ids.actor,
          },
        });
        await firstDb.attendance_session_marks.create({
          data: { ...scope, session_id: session.id, learner_id: ids.student },
        });
        sessions.push(
          await firstDb.attendance_sessions.findFirstOrThrow({
            where: { ...scope, id: session.id },
          }),
        );
      }

      const bothSnapshots = barrier();
      const firstFinished = barrier();
      let snapshots = 0;
      const attempts = [0, 0];
      const connections = new Set<number>();
      const saves = [firstDb, secondDb].map((db, index) => {
        const session = sessions[index];
        const intentId = randomUUID();
        const save = runAttendanceSerializableTransaction(db, async (tx) => {
          attempts[index] += 1;
          // A real SELECT establishes the Serializable snapshot before either append.
          const rows = await tx.$queryRaw<
            { pid: number }[]
          >`SELECT pg_backend_pid() AS pid FROM public.attendance_sessions WHERE tenant_id = ${ids.tenant}::uuid AND organization_id = ${ids.school}::uuid AND id = ${session.id}::uuid`;
          connections.add(rows[0].pid);
          if (attempts[index] === 1) {
            snapshots += 1;
            if (snapshots === 2) bothSnapshots.release();
            await bothSnapshots.ready;
            if (
              index === 1 &&
              schedule === 'committed head with stale snapshot'
            ) {
              await firstFinished.ready;
            }
          }
          // The production writer calls persistAuditWrite({ tx, fact }) in this unit.
          return writeCommit(db, tx, {
            actorId: index === 0 ? ids.actor : ids.admin,
            tenantId: ids.tenant,
            organizationId: ids.school,
            sessionId: session.id,
            dto: {
              intent_id: intentId,
              base_roster_version: session.roster_version,
              policy_version_id: policy.id,
              marks: [{ learner_id: ids.student, status: 'PRESENT' }],
            },
          });
        });
        return index === 0 ? save.finally(firstFinished.release) : save;
      });
      const outcomes = await Promise.allSettled(saves);
      for (const outcome of outcomes) {
        if (outcome.status === 'rejected') {
          const reason: unknown = outcome.reason;
          if (reason && typeof reason === 'object' && 'code' in reason) {
            console.error(`SEC102_SAVE_FAILURE code=${String(reason.code)}`);
          }
        }
      }
      expect(outcomes.map((outcome) => outcome.status)).toEqual([
        'fulfilled',
        'fulfilled',
      ]);
      expect(connections.size).toBe(2);
      expect(attempts.reduce((sum, count) => sum + count, 0)).toBeGreaterThan(
        2,
      );
      if (schedule === 'committed head with stale snapshot')
        expect(attempts).toEqual([1, 2]);

      const facts = await firstDb.audit_facts.findMany({
        where: { tenant_id: ids.tenant },
        orderBy: { sequence: 'asc' },
        take: 3,
      });
      expect(facts.map((fact) => fact.sequence)).toEqual([1n, 2n]);
      expect(facts[0].prev_hash).toBe(AUDIT_CHAIN_GENESIS_HASH);
      expect(facts[1].prev_hash).toBe(facts[0].hash);
      expect(
        await verifyTenantChain(firstDb, ids.tenant, 1n, 2n),
      ).toMatchObject({
        verified: true,
        facts_checked: 2,
      });
      for (const session of sessions) {
        const commits = await firstDb.attendance_commits.findMany({
          where: { ...scope, session_id: session.id },
          take: 2,
        });
        expect(commits).toHaveLength(1);
        expect(
          await firstDb.attendance_commit_marks.count({
            where: { ...scope, commit_id: commits[0].id },
          }),
        ).toBe(1);
        expect(
          await firstDb.audit_logs.count({
            where: { tenant_id: ids.tenant, resource_id: commits[0].id },
          }),
        ).toBe(1);
        expect(
          await firstDb.attendance_sessions.findFirst({
            where: { ...scope, id: session.id },
          }),
        ).toMatchObject({ status: 'committed' });
      }
    },
  );
});
