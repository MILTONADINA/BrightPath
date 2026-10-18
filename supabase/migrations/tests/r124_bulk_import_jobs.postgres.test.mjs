import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const { Client } = pg;
const here = dirname(fileURLToPath(import.meta.url));
const migration = await readFile(
  resolve(
    process.env.MIGRATIONS_DIR ?? join(here, '..'),
    '20260904180000_durable_bulk_import_jobs.sql',
  ),
  'utf8',
);

const ids = {
  tenant: '10000000-0000-4000-8000-000000000001',
  organization: '20000000-0000-4000-8000-000000000001',
  actor: '30000000-0000-4000-8000-000000000001',
  job: '40000000-0000-4000-8000-000000000001',
  otherJob: '40000000-0000-4000-8000-000000000002',
  oldOwner: '50000000-0000-4000-8000-000000000001',
  newOwner: '50000000-0000-4000-8000-000000000002',
  student: '60000000-0000-4000-8000-000000000001',
};

function databaseUrl() {
  const raw = process.env.R124_BULK_IMPORT_POSTGRES_URL;
  if (!raw) throw new Error('R124_BULK_IMPORT_POSTGRES_URL is required');
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_r124_bulk_import_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error(
      'R124_BULK_IMPORT_POSTGRES_URL must target a dedicated local brightpath_r124_bulk_import_* database',
    );
  }
  return raw;
}

async function client() {
  const connection = new Client({ connectionString: databaseUrl() });
  await connection.connect();
  return connection;
}

async function ensureRoles(connection) {
  for (const role of ['anon', 'authenticated', 'service_role']) {
    const present = await connection.query(
      'SELECT 1 FROM pg_roles WHERE rolname = $1',
      [role],
    );
    if (present.rowCount === 0) await connection.query(`CREATE ROLE ${role}`);
  }
  await connection.query('ALTER ROLE service_role BYPASSRLS');
}

async function reset(connection) {
  await connection.query('ROLLBACK').catch(() => undefined);
  await ensureRoles(connection);
  await connection.query(`
    DROP SCHEMA IF EXISTS public CASCADE;
    CREATE SCHEMA public;
    CREATE TABLE public.tenants (id uuid PRIMARY KEY);
    CREATE TABLE public.organizations (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL REFERENCES public.tenants(id)
    );
    CREATE TABLE public.students (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL,
      organization_id uuid NOT NULL,
      admission_number text NOT NULL,
      UNIQUE (tenant_id, admission_number)
    );
    CREATE TABLE public.student_dependent_effects (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      student_id uuid NOT NULL REFERENCES public.students(id),
      effect_type text NOT NULL
    );
  `);
  await connection.query(migration);
  await connection.query('INSERT INTO public.tenants (id) VALUES ($1)', [
    ids.tenant,
  ]);
  await connection.query(
    'INSERT INTO public.organizations (id, tenant_id) VALUES ($1, $2)',
    [ids.organization, ids.tenant],
  );
}

async function insertJob(connection, overrides = {}) {
  const value = {
    id: ids.job,
    entityType: 'students',
    key: 'a'.repeat(64),
    fingerprint: 'b'.repeat(64),
    status: 'pending',
    total: 1,
    next: 0,
    processed: 0,
    created: 0,
    failed: 0,
    attempts: 0,
    owner: null,
    lockedAt: null,
    cancelAt: null,
    rows: [{ sourceRow: 2, data: { admission_number: 'ADM-1' } }],
    ...overrides,
  };
  await connection.query(
    `INSERT INTO public.bulk_import_jobs
       (id, tenant_id, organization_id, created_by, entity_type,
        idempotency_key, request_fingerprint, status, total_rows, next_row,
        processed_rows, created_rows, failed_rows, attempts, owner_token,
        locked_at, cancel_requested_at, rows)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
    [
      value.id,
      ids.tenant,
      ids.organization,
      ids.actor,
      value.entityType,
      value.key,
      value.fingerprint,
      value.status,
      value.total,
      value.next,
      value.processed,
      value.created,
      value.failed,
      value.attempts,
      value.owner,
      value.lockedAt,
      value.cancelAt,
      JSON.stringify(value.rows),
    ],
  );
}

async function claimOne(connection, owner) {
  return connection.query(
    `WITH candidate AS (
       SELECT id FROM public.bulk_import_jobs
       WHERE (status = 'pending' AND run_after <= now())
          OR (status IN ('processing', 'cancel_requested')
              AND locked_at < now() - interval '15 minutes')
       ORDER BY run_after, created_at
       LIMIT 1 FOR UPDATE SKIP LOCKED
     )
     UPDATE public.bulk_import_jobs AS job
     SET status = CASE WHEN job.status = 'cancel_requested'
                       THEN 'cancel_requested' ELSE 'processing' END,
         attempts = attempts + 1, owner_token = $1, locked_at = now()
     FROM candidate WHERE job.id = candidate.id
     RETURNING job.*`,
    [owner],
  );
}

test('bulk-import proof owns an empty PostgreSQL 17 database', async () => {
  const connection = await client();
  try {
    const version = await connection.query('SHOW server_version_num');
    assert.equal(Math.trunc(Number(version.rows[0].server_version_num) / 10000), 17);
    const tables = await connection.query(
      `SELECT count(*)::int AS count FROM pg_tables
       WHERE schemaname NOT IN ('pg_catalog', 'information_schema')`,
    );
    assert.equal(tables.rows[0].count, 0);
  } finally {
    await connection.end();
  }
});

test('exact migration creates RLS-denied browser tables and immutable receipts', async () => {
  const connection = await client();
  try {
    await reset(connection);
    for (const role of ['anon', 'authenticated']) {
      await connection.query(`SET ROLE ${role}`);
      await assert.rejects(
        connection.query('SELECT * FROM public.bulk_import_jobs'),
        (error) => error.code === '42501',
      );
      await connection.query('RESET ROLE');
    }
    await insertJob(connection);
    await connection.query(
      `INSERT INTO public.bulk_import_row_effects
       (tenant_id, organization_id, job_id, row_index, source_row,
        entity_type, intent_fingerprint, effect_id)
       VALUES ($1,$2,$3,0,2,'students',$4,$5)`,
      [ids.tenant, ids.organization, ids.job, 'c'.repeat(64), ids.student],
    );
    await assert.rejects(
      connection.query(
        `UPDATE public.bulk_import_row_effects
         SET intent_fingerprint = $1 WHERE job_id = $2`,
        ['d'.repeat(64), ids.job],
      ),
      (error) => error.code === '23514' && /immutable/.test(error.message),
    );
    await assert.rejects(
      connection.query(
        `INSERT INTO public.bulk_import_row_effects
         (tenant_id, organization_id, job_id, row_index, source_row,
          entity_type, intent_fingerprint, effect_id)
         VALUES ($1,$2,$3,0,2,'students',$4,gen_random_uuid())`,
        [ids.tenant, ids.organization, ids.job, 'e'.repeat(64)],
      ),
      (error) => error.code === '23505',
    );
    await assert.rejects(
      connection.query(
        `INSERT INTO public.bulk_import_row_effects
         (tenant_id, organization_id, job_id, row_index, source_row,
          entity_type, intent_fingerprint, effect_id)
         VALUES ($1,$2,$3,1,3,'students',$4,$5)`,
        [ids.tenant, ids.organization, ids.job, 'c'.repeat(64), ids.student],
      ),
      (error) =>
        error.code === '23505' &&
        error.constraint === 'bulk_import_row_effects_effect_key',
    );
  } finally {
    await connection.end();
  }
});

test('concurrent SKIP LOCKED claims grant exactly one owner', async () => {
  const first = await client();
  const second = await client();
  try {
    await reset(first);
    await insertJob(first);
    await first.query('BEGIN');
    const winner = await claimOne(first, ids.oldOwner);
    const loser = await claimOne(second, ids.newOwner);
    assert.equal(winner.rowCount, 1);
    assert.equal(loser.rowCount, 0);
    await first.query('COMMIT');
  } finally {
    await first.query('ROLLBACK').catch(() => undefined);
    await first.end();
    await second.end();
  }
});

test('stale takeover rejects every old-owner checkpoint CAS', async () => {
  const connection = await client();
  try {
    await reset(connection);
    await insertJob(connection, {
      status: 'processing',
      attempts: 1,
      owner: ids.oldOwner,
      lockedAt: new Date(Date.now() - 16 * 60 * 1000),
    });
    const takeover = await claimOne(connection, ids.newOwner);
    assert.equal(takeover.rows[0].owner_token, ids.newOwner);
    const stale = await connection.query(
      `UPDATE public.bulk_import_jobs SET next_row = next_row + 1
       WHERE id = $1 AND tenant_id = $2 AND owner_token = $3`,
      [ids.job, ids.tenant, ids.oldOwner],
    );
    assert.equal(stale.rowCount, 0);
  } finally {
    await connection.end();
  }
});

test('a final durable checkpoint releases directly and purges source payload', async () => {
  const connection = await client();
  try {
    await reset(connection);
    await insertJob(connection, {
      status: 'processing',
      next: 1,
      processed: 1,
      created: 1,
      owner: ids.oldOwner,
      lockedAt: new Date(),
    });
    const released = await connection.query(
      `UPDATE public.bulk_import_jobs
       SET status = CASE WHEN failed_rows > 0 THEN 'completed_with_errors'
                         ELSE 'completed' END,
           completed_at = now(), rows = '[]', mapping = '{}',
           owner_token = NULL, locked_at = NULL
       WHERE id = $1 AND tenant_id = $2 AND owner_token = $3
         AND next_row >= total_rows
       RETURNING status, rows, mapping, owner_token`,
      [ids.job, ids.tenant, ids.oldOwner],
    );
    assert.deepEqual(released.rows[0], {
      status: 'completed',
      rows: [],
      mapping: {},
      owner_token: null,
    });
  } finally {
    await connection.end();
  }
});

test('cancel wins a determinate defer and an indeterminate row retains cancellation', async () => {
  const connection = await client();
  try {
    await reset(connection);
    await insertJob(connection, {
      status: 'processing',
      owner: ids.oldOwner,
      lockedAt: new Date(),
    });
    await connection.query(
      `UPDATE public.bulk_import_jobs
       SET status='cancel_requested', cancel_requested_at=now()
       WHERE id=$1`,
      [ids.job],
    );
    const cancelled = await connection.query(
      `UPDATE public.bulk_import_jobs
       SET status = CASE WHEN status='cancel_requested' THEN 'cancelled'
                         ELSE 'pending' END,
           completed_at = CASE WHEN status='cancel_requested' THEN now() END,
           rows = CASE WHEN status='cancel_requested' THEN '[]' ELSE rows END,
           mapping = CASE WHEN status='cancel_requested' THEN '{}' ELSE mapping END,
           owner_token=NULL, locked_at=NULL
       WHERE id=$1 AND owner_token=$2
       RETURNING status, rows, cancel_requested_at`,
      [ids.job, ids.oldOwner],
    );
    assert.equal(cancelled.rows[0].status, 'cancelled');
    assert.deepEqual(cancelled.rows[0].rows, []);
    assert.ok(cancelled.rows[0].cancel_requested_at);

    await connection.query('DELETE FROM public.bulk_import_jobs');
    await insertJob(connection, {
      status: 'processing',
      owner: ids.oldOwner,
      lockedAt: new Date(),
    });
    await connection.query(
      `UPDATE public.bulk_import_jobs
       SET status='cancel_requested', cancel_requested_at=now(),
           current_row_started_at=now() WHERE id=$1`,
      [ids.job],
    );
    const reconcile = await connection.query(
      `UPDATE public.bulk_import_jobs
       SET status = CASE WHEN status='cancel_requested'
                         THEN 'reconciliation_required' ELSE 'pending' END,
           owner_token=NULL, locked_at=NULL
       WHERE id=$1 AND owner_token=$2
       RETURNING status, cancel_requested_at, current_row_started_at`,
      [ids.job, ids.oldOwner],
    );
    assert.equal(reconcile.rows[0].status, 'reconciliation_required');
    assert.ok(reconcile.rows[0].cancel_requested_at);
    assert.ok(reconcile.rows[0].current_row_started_at);
  } finally {
    await connection.end();
  }
});

test('active-slot and count constraints reject unsafe retry/progress states', async () => {
  const connection = await client();
  try {
    await reset(connection);
    await insertJob(connection, { status: 'failed' });
    await insertJob(connection, {
      id: ids.otherJob,
      key: 'd'.repeat(64),
      fingerprint: 'e'.repeat(64),
      status: 'pending',
    });
    await assert.rejects(
      connection.query(
        `UPDATE public.bulk_import_jobs SET status='pending' WHERE id=$1`,
        [ids.job],
      ),
      (error) => error.code === '23505',
    );
    await assert.rejects(
      connection.query(
        `UPDATE public.bulk_import_jobs SET processed_rows=1 WHERE id=$1`,
        [ids.otherJob],
      ),
      (error) => error.code === '23514',
    );
  } finally {
    await connection.end();
  }
});

test('receipt, student, guardian, enrollment, and medical effects share rollback', async () => {
  const connection = await client();
  try {
    await reset(connection);
    await insertJob(connection);
    await connection.query('BEGIN');
    await connection.query(
      `INSERT INTO public.bulk_import_row_effects
       (tenant_id, organization_id, job_id, row_index, source_row,
        entity_type, intent_fingerprint, effect_id)
       VALUES ($1,$2,$3,0,2,'students',$4,$5)`,
      [ids.tenant, ids.organization, ids.job, 'c'.repeat(64), ids.student],
    );
    await connection.query(
      `INSERT INTO public.students
       (id,tenant_id,organization_id,admission_number) VALUES ($1,$2,$3,'ADM-1')`,
      [ids.student, ids.tenant, ids.organization],
    );
    for (const effect of ['guardian', 'enrollment', 'medical']) {
      await connection.query(
        `INSERT INTO public.student_dependent_effects (student_id,effect_type)
         VALUES ($1,$2)`,
        [ids.student, effect],
      );
    }
    await assert.rejects(
      connection.query(
        `INSERT INTO public.students
         (id,tenant_id,organization_id,admission_number)
         VALUES (gen_random_uuid(),$1,$2,'ADM-1')`,
        [ids.tenant, ids.organization],
      ),
      (error) => error.code === '23505',
    );
    await connection.query('ROLLBACK');
    const counts = await connection.query(
      `SELECT
         (SELECT count(*)::int FROM public.bulk_import_row_effects) receipts,
         (SELECT count(*)::int FROM public.students) students,
         (SELECT count(*)::int FROM public.student_dependent_effects) dependents`,
    );
    assert.deepEqual(counts.rows[0], {
      receipts: 0,
      students: 0,
      dependents: 0,
    });
  } finally {
    await connection.query('ROLLBACK').catch(() => undefined);
    await connection.end();
  }
});
