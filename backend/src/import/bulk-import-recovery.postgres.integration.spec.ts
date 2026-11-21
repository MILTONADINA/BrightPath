/**
 * PENDING-MIGRATION-COVERAGE: bulk_import_jobs @ 20260904180000_durable_bulk_import_jobs.sql
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import type { PrismaService } from '../prisma/prisma.service';
import { PendingMigrationException } from '../common/pending-schema.helper';
import { BulkImportJobStore } from './bulk-import-job.store';
import { BulkImportProcessorService } from './bulk-import-processor.service';
import type { BulkImportRowExecutor } from './bulk-import-row.executor';
import type { BulkImportJobRecord } from './bulk-import.types';

const ids = {
  tenant: '10000000-0000-4000-8000-000000000001',
  org: '20000000-0000-4000-8000-000000000001',
  actor: '30000000-0000-4000-8000-000000000001',
  job: '40000000-0000-4000-8000-000000000001',
  oldOwner: '50000000-0000-4000-8000-000000000001',
};

function localDatabaseUrl(): string {
  const raw = process.env.R124_BULK_IMPORT_POSTGRES_URL;
  if (!raw) throw new Error('R124_BULK_IMPORT_POSTGRES_URL is required');
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_r124_bulk_import_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error(
      'The import recovery proof requires its dedicated local database',
    );
  }
  return raw;
}

async function withHostClockSkew<T>(
  skewMs: number,
  work: () => Promise<T>,
): Promise<T> {
  jest.useFakeTimers({
    now: Date.now() + skewMs,
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });
  try {
    return await work();
  } finally {
    jest.useRealTimers();
  }
}

if (!process.env.R124_BULK_IMPORT_POSTGRES_URL) {
  describe('bulk-import PostgreSQL harness admission', () => {
    it('requires an explicitly supplied runner-owned database, without ambient fallback', () => {
      expect(localDatabaseUrl).toThrow(
        'R124_BULK_IMPORT_POSTGRES_URL is required',
      );
    });
  });
}

// INV-VERIFY-014: the canonical environment proves admission only; the owning
// PostgreSQL gate separately floors all declared real database cases. Do not
// register skipped behavioral cases or pretend the admission case ran them.
const describePg = process.env.R124_BULK_IMPORT_POSTGRES_URL
  ? describe
  : (_name: string, _suite: () => void) => undefined;

describePg(
  'production import coordinator/store recovery [PENDING MIGRATION — NOT DEPLOYED: bulk_import_jobs]',
  () => {
    let pool: Pool;
    let prisma: PrismaClient;
    let store: BulkImportJobStore;
    let processor: BulkImportProcessorService;
    const execute = jest.fn();

    beforeAll(async () => {
      pool = new Pool({ connectionString: localDatabaseUrl() });
      prisma = new PrismaClient({
        adapter: new PrismaPg(pool, { schema: 'public' }),
      });
      store = new BulkImportJobStore(prisma as unknown as PrismaService);
      processor = new BulkImportProcessorService(
        prisma as unknown as PrismaService,
        store,
        { execute } as unknown as BulkImportRowExecutor,
      );
      for (const role of ['anon', 'authenticated', 'service_role']) {
        const present = await pool.query(
          'SELECT 1 FROM pg_roles WHERE rolname=$1',
          [role],
        );
        if (present.rowCount === 0) await pool.query(`CREATE ROLE ${role}`);
      }
    });

    beforeEach(async () => {
      jest.restoreAllMocks();
      execute.mockReset();
      // The URL guard above admits only the runner-owned disposable database.
      await pool.query(`DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;
      CREATE TABLE tenants (id uuid PRIMARY KEY);
      CREATE TABLE organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES tenants(id));
      CREATE TABLE proof_effects (job_id uuid, row_index integer, PRIMARY KEY (job_id, row_index));`);
      // supabase/migrations is outside backend/ (INV-VERIFY-096): the host gate
      // that owns this disposable database supplies its path, and an unset input
      // fails loudly rather than falling back to a mount-relative guess.
      const migrationRoot = process.env.MIGRATIONS_DIR;
      if (!migrationRoot) {
        throw new Error(
          'MIGRATIONS_DIR is required for the bulk-import PostgreSQL proof',
        );
      }
      await pool.query(
        readFileSync(
          resolve(migrationRoot, '20260904180000_durable_bulk_import_jobs.sql'),
          'utf8',
        ),
      );
      await pool.query('INSERT INTO tenants(id) VALUES ($1)', [ids.tenant]);
      await pool.query(
        'INSERT INTO organizations(id,tenant_id) VALUES ($1,$2)',
        [ids.org, ids.tenant],
      );
      // The downstream effect boundary is deliberately simulated. The actual
      // processor, claim/checkpoint/release SQL and Prisma queries run unchanged.
      // This proves coordinator recovery, not the student/staff business effects.
      execute.mockImplementation(async (job: BulkImportJobRecord) => {
        await pool.query(
          'INSERT INTO proof_effects VALUES ($1,$2) ON CONFLICT DO NOTHING',
          [job.id, job.next_row],
        );
      });
    });

    afterAll(async () => {
      await prisma?.$disconnect();
      await pool?.end();
    });

    async function seed(started = true) {
      await pool.query(
        `INSERT INTO bulk_import_jobs
      (id, tenant_id, organization_id, created_by, entity_type,
       idempotency_key, request_fingerprint, rows, total_rows, status,
       owner_token, locked_at, current_row_started_at, cancel_requested_at)
      VALUES ($1,$2,$3,$4,'students',$5,$6,$7::jsonb,2,'cancel_requested',
              $8,now()-interval '16 minutes',CASE WHEN $9 THEN now()-interval '16 minutes' END,now())`,
        [
          ids.job,
          ids.tenant,
          ids.org,
          ids.actor,
          'a'.repeat(64),
          'b'.repeat(64),
          JSON.stringify([
            { sourceRow: 2, data: {} },
            { sourceRow: 3, data: {} },
          ]),
          ids.oldOwner,
          started,
        ],
      );
    }

    async function current() {
      return store.owned(ids.job, ids.tenant, ids.actor);
    }

    it('reclaims the actual cancelled status and checkpoints only its already-started row', async () => {
      await seed();
      const result = await processor.drain(20, 10_000);
      expect(result.rows).toBe(1);
      expect(execute).toHaveBeenCalledTimes(1);
      expect(execute.mock.calls[0][1].sourceRow).toBe(2);
      expect(await current()).toMatchObject({
        status: 'cancelled',
        next_row: 1,
        created_rows: 1,
        failed_rows: 0,
        rows: [],
      });
      expect((await pool.query('SELECT * FROM proof_effects')).rows).toEqual([
        { job_id: ids.job, row_index: 0 },
      ]);
    });

    it('cancels a never-started row without admitting a new effect', async () => {
      await seed(false);
      await processor.drain(20, 10_000);
      expect(execute).not.toHaveBeenCalled();
      expect(await current()).toMatchObject({
        status: 'cancelled',
        next_row: 0,
        rows: [],
      });
    });

    it('admits only an already-started cancelled row at the durable start CAS', async () => {
      await seed(false);
      const job = (await store.claimOne())!;
      await expect(store.markRowStarted(job)).resolves.toBe(false);
      await pool.query(
        'UPDATE bulk_import_jobs SET current_row_started_at=now() WHERE id=$1',
        [ids.job],
      );
      await expect(store.markRowStarted(job)).resolves.toBe(true);
    });

    it('refuses a release that would purge an unresolved row', async () => {
      await seed();
      const job = (await store.claimOne())!;
      await expect(store.release(job)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      expect(await current()).toMatchObject({
        status: 'cancel_requested',
        next_row: 0,
      });
      expect((await current()).rows).toHaveLength(2);
    });

    it('rejects an old owner checkpoint after another instance reclaims the job', async () => {
      await seed();
      const old = await current();
      const claimed = (await store.claimOne())!;
      expect(claimed.owner_token).not.toBe(old.owner_token);
      await expect(store.recordOutcome(old)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      expect((await current()).next_row).toBe(0);
    });

    it.each([false, true])(
      'recovers cancellation after a lost checkpoint acknowledgement (committed=%s)',
      async (committed) => {
        await seed();
        const original = store.recordOutcome.bind(store);
        const checkpoint = jest
          .spyOn(store, 'recordOutcome')
          .mockImplementationOnce(async (...args) => {
            if (committed) await original(...args);
            throw new ServiceUnavailableException(
              'checkpoint acknowledgement lost',
            );
          });
        await processor.drain(20, 10_000);
        const uncertain = await current();
        expect(uncertain.status).toBe('reconciliation_required');
        expect(uncertain.rows).toHaveLength(2);
        expect(uncertain.next_row).toBe(committed ? 1 : 0);
        checkpoint.mockRestore();
        await store.retry(uncertain);
        await processor.drain(20, 10_000);
        expect(await current()).toMatchObject({
          status: 'cancelled',
          next_row: 1,
          created_rows: 1,
          failed_rows: 0,
          rows: [],
        });
        expect((await pool.query('SELECT * FROM proof_effects')).rows).toEqual([
          { job_id: ids.job, row_index: 0 },
        ]);
        expect(execute).toHaveBeenCalledTimes(committed ? 1 : 2);
      },
    );

    it.each([-3_600_000, 3_600_000])(
      'uses database-clock retry eligibility despite host clock skew (%s ms)',
      async (skewMs) => {
        await seed();
        const claimed = (await store.claimOne())!;
        await store.defer(claimed, 'unknown checkpoint', true);
        const uncertain = await current();
        const before = await pool.query(
          'SELECT clock_timestamp()::text AS boundary',
        );
        await withHostClockSkew(skewMs, () => store.retry(uncertain));
        const scheduled = await pool.query(
          `SELECT run_after BETWEEN $2::timestamptz AND clock_timestamp()
             AS scheduled_by_database
           FROM bulk_import_jobs WHERE id=$1`,
          [ids.job, before.rows[0].boundary],
        );
        expect(scheduled.rows).toEqual([{ scheduled_by_database: true }]);
      },
    );

    it.each([
      { skewMs: -3_600_000, expired: false },
      { skewMs: -3_600_000, expired: true },
      { skewMs: 3_600_000, expired: false },
      { skewMs: 3_600_000, expired: true },
    ])(
      'uses database lease age under host skew: %j',
      async ({ skewMs, expired }) => {
        await seed();
        if (!expired)
          await pool.query(
            'UPDATE bulk_import_jobs SET locked_at=now() WHERE id=$1',
            [ids.job],
          );
        const claimed = await withHostClockSkew(skewMs, () => store.claimOne());
        if (expired) {
          expect(claimed?.id).toBe(ids.job);
          expect(claimed?.owner_token).not.toBe(ids.oldOwner);
        } else {
          expect(claimed).toBeNull();
          expect((await current()).owner_token).toBe(ids.oldOwner);
        }
      },
    );

    it.each([
      { skewMs: -3_600_000, ready: false },
      { skewMs: -3_600_000, ready: true },
      { skewMs: 3_600_000, ready: false },
      { skewMs: 3_600_000, ready: true },
    ])(
      'reports database-eligible backlog under host skew: %j',
      async ({ skewMs, ready }) => {
        await seed();
        await pool.query(
          `UPDATE bulk_import_jobs SET status='pending',
         run_after=now() + CASE WHEN $2 THEN interval '-1 second' ELSE interval '30 minutes' END
         WHERE id=$1`,
          [ids.job, ready],
        );
        const report = await withHostClockSkew(skewMs, () =>
          processor.drain(0),
        );
        expect(report).toEqual({
          jobs: 0,
          rows: 0,
          remaining: ready ? 1 : 0,
          reconciliation: 0,
        });
        expect(execute).not.toHaveBeenCalled();
      },
    );

    it.each([
      { boundary: 'claim', missing: 'table' },
      { boundary: 'claim', missing: 'column' },
      { boundary: 'backlog', missing: 'table' },
      { boundary: 'backlog', missing: 'column' },
    ])(
      'reports missing raw-query schema through the canonical boundary: %j',
      async ({ boundary, missing }) => {
        await pool.query(
          missing === 'table'
            ? 'ALTER TABLE bulk_import_jobs RENAME TO unavailable_bulk_import_jobs'
            : 'ALTER TABLE bulk_import_jobs DROP COLUMN run_after',
        );
        const attempt =
          boundary === 'claim' ? store.claimOne() : processor.drain(0);
        await expect(attempt).rejects.toBeInstanceOf(PendingMigrationException);
      },
    );

    it('preserves the failed job when another import wins the retry slot race', async () => {
      await seed();
      await pool.query(
        "UPDATE bulk_import_jobs SET status='failed' WHERE id=$1",
        [ids.job],
      );
      const failed = await current();
      await pool.query(
        `INSERT INTO bulk_import_jobs
         (id, tenant_id, organization_id, created_by, entity_type,
          idempotency_key, request_fingerprint, rows, total_rows)
         SELECT $2::uuid, tenant_id, organization_id, created_by, entity_type,
                repeat('c',64), repeat('d',64), rows, total_rows
         FROM bulk_import_jobs WHERE id=$1`,
        [ids.job, '40000000-0000-4000-8000-000000000002'],
      );
      // The availability read may race a competing INSERT. Only the real
      // database constraint can arbitrate the subsequent production UPDATE.
      jest
        .spyOn(prisma.bulk_import_jobs, 'findFirst')
        .mockResolvedValueOnce(null);
      await expect(store.retry(failed)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect((await current()).status).toBe('failed');
    });

    it('never turns a checkpoint 4xx into a failed business row or a second checkpoint', async () => {
      await seed();
      const checkpoint = jest
        .spyOn(store, 'recordOutcome')
        .mockRejectedValueOnce(new BadRequestException('checkpoint rejected'));
      await processor.drain(20, 10_000);
      expect(checkpoint).toHaveBeenCalledTimes(1);
      expect(await current()).toMatchObject({
        status: 'reconciliation_required',
        next_row: 0,
        created_rows: 0,
        failed_rows: 0,
      });
      expect((await current()).rows).toHaveLength(2);
    });

    it.each([false, true])(
      'preserves cancellation certainty when worker failure terminalizes (started=%s)',
      async (started) => {
        await seed(started);
        const claimed = (await store.claimOne())!;
        await store.fail(claimed, 'current authorization was revoked');
        const result = await current();
        expect(result).toMatchObject({
          status: started ? 'reconciliation_required' : 'cancelled',
          next_row: 0,
          created_rows: 0,
          failed_rows: 0,
          owner_token: null,
        });
        expect(result.rows).toHaveLength(started ? 2 : 0);
        expect(result.completed_at === null).toBe(started);
        expect((await pool.query('SELECT * FROM proof_effects')).rows).toEqual(
          [],
        );
      },
    );

    it('does not let a stale worker defer or fail the newly claimed job', async () => {
      await seed();
      const old = await current();
      const claimed = (await store.claimOne())!;
      await store.defer(old, 'stale outcome', true);
      await store.fail(old, 'stale failure');
      expect(await current()).toMatchObject({
        status: 'cancel_requested',
        owner_token: claimed.owner_token,
        next_row: 0,
        last_error: null,
      });
      expect((await current()).rows).toHaveLength(2);
    });
  },
);
