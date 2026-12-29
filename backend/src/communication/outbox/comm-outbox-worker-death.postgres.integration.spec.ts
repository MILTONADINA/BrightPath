/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001), INV-TENANCY-030
 * harness: the outbox survives the death of a real worker process. Runs against
 * the runner-owned PostgreSQL database carrying the whole migration chain. Each
 * worker is a separate OS process (fork) that runs the production claim and
 * effect-marker transitions and is then killed with SIGKILL, so no in-process
 * state, pool or module cache survives it. The test process plays the next worker:
 * it runs the production lease reclaim and a fresh claim, and proves that
 *  - a row whose effect marker was written is never sent again: it becomes
 *    indeterminate, with its recipient operation and an audit row, and the dead
 *    worker's late write loses the compare-and-set;
 *  - a row claimed but not yet marked returns to the queue and is claimed again
 *    exactly once, and the dead worker's stale marker loses;
 *  - concurrent worker processes claim disjoint rows.
 */
import type { Pool } from 'pg';
import { Pool as PgPool } from 'pg';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  commitAsReplica,
  describeGuardedHistory,
  fixtureId,
  guardedHistoryDatabaseUrl,
  openPool,
  registerAdmissionCase,
} from '../../common/guarded-history-postgres.spec-helper';
import {
  claimOutboxRows,
  finishOutboxRow,
  markDispatching,
  reclaimExpiredLeases,
} from './comm-outbox-transition.helper';
import {
  INDETERMINATE_LEASE,
  OUTBOX_ACCEPTED,
  OUTBOX_DISPATCHING,
  OUTBOX_INDETERMINATE,
  OUTBOX_LEASED,
  OUTBOX_QUEUED,
} from './comm-outbox-rules.helper';
import {
  DEATH_ACCOUNT,
  DEATH_PROVIDER,
  startWorker,
  type WorkerReport,
} from './comm-outbox-worker-death.spec-helper';

const TENANT = fixtureId(9023, 1);
const ORG = fixtureId(9023, 2);
const SENDER = fixtureId(9023, 3);
const MESSAGE = fixtureId(9023, 4);
const OPERATION = fixtureId(9023, 5);
const PRINCIPAL = fixtureId(9023, 6);
const BATCH = fixtureId(9023, 7);
const RELATIONSHIP_BASE = 100;
const OUTBOX_BASE = 200;
const T0 = Date.parse('2031-01-01T00:00:00.000Z');
const at = (seconds: number) => new Date(T0 + seconds * 1000);

function outboxRow(n: number, withOperation: boolean): string {
  const id = fixtureId(9023, OUTBOX_BASE + n);
  const relationship = fixtureId(9023, RELATIONSHIP_BASE + n);
  return `INSERT INTO public.comm_outbox
    (id, tenant_id, organization_id, channel, purpose, recipient_relationship_id, body,
     reserved_segments, budget_version, batch_intent_id, request_digest, enqueued_by,
     created_at, message_id, recipient_operation_id)
    VALUES ('${id}', '${TENANT}', '${ORG}', 'sms', 'fr023-worker-death',
     '${relationship}', ${withOperation ? 'NULL' : `'Proof body ${n}'`}, 1, 1, '${BATCH}',
     '${'d'.repeat(64)}', '${SENDER}', now() - interval '${1000 - n} seconds',
     ${withOperation ? `'${MESSAGE}'` : 'NULL'}, ${withOperation ? `'${OPERATION}'` : 'NULL'});`;
}

const RESET = `DELETE FROM public.comm_outbox WHERE tenant_id = '${TENANT}';
  DELETE FROM public.comm_recipient_operations WHERE tenant_id = '${TENANT}';
  INSERT INTO public.tenants (id, name, type, slug, country_code)
    VALUES ('${TENANT}', 'Outbox worker death proof', 'standalone', 'fr023-worker-death', 'KE')
    ON CONFLICT (id) DO NOTHING;`;

const OPERATION_ROW = `INSERT INTO public.comm_recipient_operations
  (id, tenant_id, organization_id, message_id, recipient_principal_id,
   recipient_relationship_id, channel)
  VALUES ('${OPERATION}', '${TENANT}', '${ORG}', '${MESSAGE}', '${PRINCIPAL}',
   '${fixtureId(9023, RELATIONSHIP_BASE + 1)}', 'sms');`;

registerAdmissionCase('communication outbox worker death');

describeGuardedHistory(
  'feature 09 FR-023 BP-BLUEPRINT-0301-R02-AC-001 BP-BLUEPRINT-0478-R04-AC-001 register row proof: outbox worker death on real PostgreSQL (separate worker processes)',
  () => {
    let pool: Pool;
    let servicePool: PgPool;
    let prisma: PrismaClient;
    let db: PrismaClient;

    beforeAll(async () => {
      pool = openPool();
      servicePool = new PgPool({
        connectionString: guardedHistoryDatabaseUrl(),
        options: '-c role=service_role',
        max: 2,
      });
      prisma = new PrismaClient({ adapter: new PrismaPg(servicePool) });
      db = prisma;
    });

    afterAll(async () => {
      await prisma.$disconnect();
      await servicePool.end();
      await pool.end();
    });

    async function seed(rows: string): Promise<void> {
      await commitAsReplica(pool, `${RESET}\n${rows}`);
    }

    async function outbox(n: number) {
      const result = await pool.query<{
        state: string;
        generation: number;
        suppression_reason: string | null;
        provider: string | null;
        provider_account_ref: string | null;
        attempt: number;
      }>(
        `SELECT state, generation, suppression_reason, provider, provider_account_ref, attempt
           FROM public.comm_outbox WHERE id = $1`,
        [fixtureId(9023, OUTBOX_BASE + n)],
      );
      return result.rows[0];
    }

    function claimedIds(report: WorkerReport): string[] {
      if (report.kind !== 'claimed') throw new Error(report.kind);
      return report.rows.map((row) => row.id);
    }

    async function claimInFreshProcess(now: Date, limit = 10) {
      const worker = startWorker({
        url: guardedHistoryDatabaseUrl(),
        mode: 'claim-and-exit',
        now: now.toISOString(),
        limit,
      });
      await worker.next('ready');
      worker.go();
      const ids = claimedIds(await worker.next('claimed'));
      expect(await worker.exit).toEqual({ code: 0, signal: null });
      return ids;
    }

    it('FR-023 a worker killed after the effect marker leaves the row indeterminate and never resent', async () => {
      await seed(`${OPERATION_ROW}\n${outboxRow(1, true)}`);
      const worker = startWorker({
        url: guardedHistoryDatabaseUrl(),
        mode: 'mark-and-hang',
        now: at(0).toISOString(),
        limit: 1,
      });
      await worker.next('ready');
      worker.go();
      const marked = await worker.next('marked');
      if (marked.kind !== 'marked') throw new Error(marked.kind);
      expect(marked.generation).toBe(2);
      worker.kill();
      expect(await worker.exit).toEqual({ code: null, signal: 'SIGKILL' });

      expect(await outbox(1)).toMatchObject({
        state: OUTBOX_DISPATCHING,
        generation: 2,
        provider: DEATH_PROVIDER,
        provider_account_ref: DEATH_ACCOUNT,
        attempt: 1,
      });
      // The lease has not expired yet: nothing is reclaimed.
      await expect(reclaimExpiredLeases(db, 10, at(59))).resolves.toEqual({
        requeued: 0,
        indeterminate: 0,
      });
      await expect(reclaimExpiredLeases(db, 10, at(61))).resolves.toEqual({
        requeued: 0,
        indeterminate: 1,
      });
      expect(await outbox(1)).toMatchObject({
        state: OUTBOX_INDETERMINATE,
        generation: 3,
        suppression_reason: INDETERMINATE_LEASE,
        provider: DEATH_PROVIDER,
      });
      const operation = await pool.query<{ state: string }>(
        `SELECT state FROM public.comm_recipient_operations WHERE id = $1`,
        [OPERATION],
      );
      expect(operation.rows[0].state).toBe(OUTBOX_INDETERMINATE);
      const audit = await pool.query<{ count: string }>(
        `SELECT count(*) FROM public.audit_logs
          WHERE resource_type = 'comm_outbox' AND resource_id = $1
            AND changes->>'state' = 'indeterminate'`,
        [fixtureId(9023, OUTBOX_BASE + 1)],
      );
      expect(Number(audit.rows[0].count)).toBeGreaterThanOrEqual(1);

      // A fresh worker process never claims it again.
      await expect(claimInFreshProcess(at(120))).resolves.toEqual([]);
      // The dead worker's acceptance, arriving late, loses the compare-and-set.
      await expect(
        finishOutboxRow(
          db,
          marked.row,
          { state: OUTBOX_DISPATCHING, generation: 2 },
          {
            state: OUTBOX_ACCEPTED,
            providerReference: 'late',
            releases: false,
          },
          at(130),
        ),
      ).resolves.toBe(false);
      expect(await outbox(1)).toMatchObject({
        state: OUTBOX_INDETERMINATE,
        generation: 3,
      });
    });

    it('FR-023 a worker killed before the effect marker returns the row to the queue, claimed again exactly once', async () => {
      await seed(outboxRow(1, false));
      const worker = startWorker({
        url: guardedHistoryDatabaseUrl(),
        mode: 'claim-and-hang',
        now: at(0).toISOString(),
        limit: 1,
      });
      await worker.next('ready');
      worker.go();
      const claimed = await worker.next('claimed');
      if (claimed.kind !== 'claimed') throw new Error(claimed.kind);
      expect(claimed.rows).toHaveLength(1);
      expect(claimed.rows[0]).toEqual({
        id: fixtureId(9023, OUTBOX_BASE + 1),
        tenant_id: TENANT,
        organization_id: ORG,
        purpose: 'fr023-worker-death',
        recipient_relationship_id: fixtureId(9023, RELATIONSHIP_BASE + 1),
        body: 'Proof body 1',
        generation: 1,
        enqueued_by: SENDER,
        effect_id: expect.any(String),
        message_id: null,
        recipient_operation_id: null,
        budget_version: 1,
      });
      worker.kill();
      expect(await worker.exit).toEqual({ code: null, signal: 'SIGKILL' });
      expect(await outbox(1)).toMatchObject({
        state: OUTBOX_LEASED,
        generation: 1,
      });

      await expect(reclaimExpiredLeases(db, 10, at(61))).resolves.toEqual({
        requeued: 1,
        indeterminate: 0,
      });
      expect(await outbox(1)).toMatchObject({
        state: OUTBOX_QUEUED,
        generation: 2,
        provider: null,
      });
      // The dead worker's stale claim cannot write the effect marker.
      await expect(
        markDispatching(db, claimed.rows[0], at(62), {
          provider: DEATH_PROVIDER,
          accountRef: DEATH_ACCOUNT,
        }),
      ).resolves.toBeNull();
      const [first, second] = await Promise.all([
        claimInFreshProcess(at(63)),
        claimInFreshProcess(at(63)),
      ]);
      expect([...first, ...second]).toEqual([fixtureId(9023, OUTBOX_BASE + 1)]);
      expect(await outbox(1)).toMatchObject({
        state: OUTBOX_LEASED,
        generation: 3,
        attempt: 0,
      });
    });

    it('FR-023 concurrent worker processes draining one queue claim every row exactly once', async () => {
      const count = 400;
      await seed(
        Array.from({ length: count }, (_, i) => outboxRow(i + 1, false)).join(
          '\n',
        ),
      );
      // Each process claims two rows at a time until the queue is empty, so the
      // four processes contend for the same rows hundreds of times.
      const workers = Array.from({ length: 4 }, () =>
        startWorker({
          url: guardedHistoryDatabaseUrl(),
          mode: 'drain-and-exit',
          now: at(0).toISOString(),
          limit: 2,
        }),
      );
      await Promise.all(workers.map((worker) => worker.next('ready')));
      workers.forEach((worker) => worker.go());
      const claims = await Promise.all(
        workers.map(async (worker) => claimedIds(await worker.next('claimed'))),
      );
      const exits = await Promise.all(workers.map((worker) => worker.exit));
      expect(exits).toEqual(workers.map(() => ({ code: 0, signal: null })));
      const all = claims.flat();
      expect(new Set(all).size).toBe(all.length);
      expect(all.sort()).toEqual(
        Array.from({ length: count }, (_, i) =>
          fixtureId(9023, OUTBOX_BASE + i + 1),
        ).sort(),
      );
      const states = await pool.query<{ state: string; generation: number }>(
        `SELECT DISTINCT state, generation FROM public.comm_outbox WHERE tenant_id = $1`,
        [TENANT],
      );
      expect(states.rows).toEqual([{ state: OUTBOX_LEASED, generation: 1 }]);
      // The test process, as one more worker, finds nothing left to claim.
      await expect(claimOutboxRows(db, count, at(1))).resolves.toEqual([]);
    });
  },
);
