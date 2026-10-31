// Clauses: INV-CONC-001 (two real sessions; only the database may serialize) and
// INV-VERIFY-002 (pinned by BPA_TRANSPORT_POSTGRES_TEST_FLOOR in the runner).
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test, { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

/**
 * BPA-TRANSPORT (feature 38) real-PostgreSQL concurrency proof.
 *
 * PGlite is single-connection, so it cannot show two independent sessions
 * interleaving. The custody guarantees that depend on that interleaving - one
 * custody outcome per learner and trip, whichever kind arrives first - are
 * proved here against the exact migration on a real server, with the writers
 * running as service_role (the role the backend uses) under the default READ
 * COMMITTED isolation that appendCustodyEvent runs in.
 *
 * Gate [17] pins this file in run-r124-finance-postgres-regression.sh; it needs
 * BPA_TRANSPORT_POSTGRES_URL naming a dedicated, empty local database.
 */
const { Client } = pg;
const here = dirname(fileURLToPath(import.meta.url));
const migration = await readFile(
  resolve(
    process.env.MIGRATIONS_DIR ?? join(here, '..'),
    '20261020000100_bpa_transport.sql',
  ),
  'utf8',
);
const followUpMigrations = await Promise.all(
  [
    '20261020000200_transport_assignment_intent_consent.sql',
    '20261023000100_transport_evidence_history_and_guards.sql',
  ].map((file) =>
    readFile(resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'), file), 'utf8'),
  ),
);
// The exact statement loadAuthoritiesLocked sends (pinned by the backend unit
// spec transport-authority-lock.spec.ts), with the recipient clause.
const authorityLock = (
  await readFile(join(here, 'fixtures', 'bpa_transport_authority_lock.sql'), 'utf8')
).trim();
const authorityLockAllRecipients = authorityLock.replace(
  ' AND recipient_ref = $4',
  '',
);
const baseSchema = await readFile(
  join(here, 'fixtures', 'bpa_transport_base_schema.sql'),
  'utf8',
);

const ids = {
  tenant: '10000000-0000-4000-8000-000000000001',
  school: '20000000-0000-4000-8000-000000000001',
  vehicle: '30000000-0000-4000-8000-000000000001',
  route: '40000000-0000-4000-8000-000000000001',
  trip: '50000000-0000-4000-8000-000000000001',
  officer: '60000000-0000-4000-8000-000000000001',
  driverA: '60000000-0000-4000-8000-000000000002',
  driverB: '60000000-0000-4000-8000-000000000003',
};
const learner = (n) => `70000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const eventId = (n) => `80000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const WAIT_MS = 15_000;

function databaseUrl() {
  const raw = process.env.BPA_TRANSPORT_POSTGRES_URL;
  if (!raw) throw new Error('BPA_TRANSPORT_POSTGRES_URL is required');
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_bpa_transport_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error(
      'BPA_TRANSPORT_POSTGRES_URL must target a dedicated local brightpath_bpa_transport_* database',
    );
  }
  return raw;
}

async function connect() {
  const connection = new Client({ connectionString: databaseUrl() });
  await connection.connect();
  return connection;
}

/** A backend-like session: service_role, default READ COMMITTED. */
async function writer() {
  const connection = await connect();
  await connection.query('SET ROLE service_role');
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

let admin;

async function initialize() {
  admin = await connect();
  const existing = await admin.query(
    "SELECT count(*)::int AS count FROM pg_tables WHERE schemaname = 'public'",
  );
  assert.equal(
    existing.rows[0].count,
    0,
    'the transport proof refuses to overwrite a nonempty database',
  );
  await ensureRoles(admin);
  // Supabase gives service_role ALL on every table created in public; without
  // this the privilege proofs below would pass vacuously.
  await admin.query(
    'ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role',
  );
  await admin.query(baseSchema);
  await admin.query(migration);
  for (const followUp of followUpMigrations) await admin.query(followUp);
  await admin.query(`
    INSERT INTO public.tenants (id) VALUES ('${ids.tenant}');
    INSERT INTO public.organizations (id, tenant_id)
      VALUES ('${ids.school}', '${ids.tenant}');
    INSERT INTO public.transport_vehicles (id, tenant_id, organization_id, capacity)
      VALUES ('${ids.vehicle}', '${ids.tenant}', '${ids.school}', 40);
    INSERT INTO public.transport_routes (id, tenant_id, organization_id)
      VALUES ('${ids.route}', '${ids.tenant}', '${ids.school}');
    INSERT INTO public.transport_trips (id, tenant_id, vehicle_id, route_id, trip_date)
      VALUES ('${ids.trip}', '${ids.tenant}', '${ids.vehicle}', '${ids.route}', '2026-10-12');
  `);
}

/** A boarded learner: student, current assignment and the boarded event. */
async function boardedLearner(n) {
  await admin.query(
    `INSERT INTO public.students (id, tenant_id, organization_id)
     VALUES ($1, $2, $3)`,
    [learner(n), ids.tenant, ids.school],
  );
  await admin.query(
    `INSERT INTO public.transport_trip_assignments
       (tenant_id, organization_id, trip_id, student_id, consent_ref,
        intent_id, created_by)
     VALUES ($1, $2, $3, $4, 'consent', gen_random_uuid(), $5)`,
    [ids.tenant, ids.school, ids.trip, learner(n), ids.officer],
  );
  await admin.query(
    `INSERT INTO public.transport_custody_events
       (id, tenant_id, organization_id, trip_id, student_id, kind,
        recorded_by, captured_at)
     VALUES ($1, $2, $3, $4, $5, 'boarded', $6, now())`,
    [eventId(n * 10), ids.tenant, ids.school, ids.trip, learner(n), ids.driverA],
  );
}

const insertEvent = (connection, n, slot, kind, recordedBy) =>
  connection.query(
    `INSERT INTO public.transport_custody_events
       (id, tenant_id, organization_id, trip_id, student_id, kind,
        recorded_by, recipient_ref, verification_ref, captured_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())`,
    [
      eventId(n * 10 + slot),
      ids.tenant,
      ids.school,
      ids.trip,
      learner(n),
      kind,
      recordedBy,
      kind === 'alighted' ? 'guardian-ref' : null,
      kind === 'alighted' ? 'id-check-1' : null,
    ],
  );

const eventKinds = async (n) =>
  (
    await admin.query(
      `SELECT kind FROM public.transport_custody_events
       WHERE tenant_id = $1 AND trip_id = $2 AND student_id = $3
       ORDER BY kind`,
      [ids.tenant, ids.trip, learner(n)],
    )
  ).rows.map((row) => row.kind);

/** Poll until backend `pid` is blocked on a lock (or time out). */
async function waitUntilBlocked(pid) {
  const deadline = Date.now() + WAIT_MS;
  while (Date.now() < deadline) {
    const state = await admin.query(
      `SELECT wait_event_type FROM pg_stat_activity WHERE pid = $1`,
      [pid],
    );
    if (state.rows[0]?.wait_event_type === 'Lock') return true;
    await new Promise((done) => setTimeout(done, 25));
  }
  return false;
}

/**
 * Session A inserts `first` and holds its transaction open; session B then
 * inserts `second` for the same learner. Returns what B experienced and the
 * final events. B is released only by A's commit, exactly as two devices that
 * synced at the same moment would be.
 */
async function race(n, first, second) {
  const a = await writer();
  const b = await writer();
  // Read B's pid BEFORE its insert is in flight: a connection that is waiting
  // on a lock cannot answer another query.
  const bPid = (await b.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  try {
    await a.query('BEGIN');
    await insertEvent(a, n, 1, first, ids.driverA);
    await b.query('BEGIN');
    const pending = insertEvent(b, n, 2, second, ids.driverB).then(
      () => ({ ok: true }),
      (error) => ({ ok: false, code: error.code, message: error.message }),
    );
    const blocked = await waitUntilBlocked(bPid);
    await a.query('COMMIT');
    const outcome = await pending;
    await b.query(outcome.ok ? 'COMMIT' : 'ROLLBACK');
    return { blocked, outcome, kinds: await eventKinds(n) };
  } finally {
    await a.query('ROLLBACK').catch(() => undefined);
    await b.query('ROLLBACK').catch(() => undefined);
    await a.end();
    await b.end();
  }
}

before(initialize);
after(async () => {
  await admin?.end();
});

test('a confirmed release and a concurrent uncertain report cannot both commit', async () => {
  await boardedLearner(1);
  const result = await race(1, 'alighted', 'uncertain');
  assert.equal(
    result.blocked,
    true,
    'the second writer must wait for the first (a row lock on the assignment)',
  );
  assert.equal(result.outcome.ok, false, 'the second custody change is refused');
  assert.equal(result.outcome.code, '23514');
  assert.match(result.outcome.message, /already handed over/);
  assert.deepEqual(result.kinds, ['alighted', 'boarded']);
});

test('an uncertain report that commits first stops a concurrent release', async () => {
  await boardedLearner(2);
  const result = await race(2, 'uncertain', 'alighted');
  assert.equal(result.blocked, true);
  assert.equal(result.outcome.ok, false);
  assert.equal(result.outcome.code, '23514');
  assert.deepEqual(
    result.kinds,
    ['boarded', 'uncertain'],
    'an uncertain handover is never buried under a release',
  );
});

test('two concurrent releases of one learner leave exactly one transition', async () => {
  await boardedLearner(3);
  const result = await race(3, 'alighted', 'alighted');
  assert.equal(result.blocked, true);
  assert.equal(result.outcome.ok, false);
  assert.ok(
    ['23514', '23505'].includes(result.outcome.code),
    `unexpected refusal ${result.outcome.code}`,
  );
  assert.deepEqual(result.kinds, ['alighted', 'boarded']);
});

test('ending a seat serialises with a concurrent boarding: nobody boards under an ended assignment', async () => {
  const n = 7;
  await admin.query(
    `INSERT INTO public.students (id, tenant_id, organization_id)
     VALUES ($1, $2, $3)`,
    [learner(n), ids.tenant, ids.school],
  );
  await admin.query(
    `INSERT INTO public.transport_trip_assignments
       (tenant_id, organization_id, trip_id, student_id, consent_ref,
        intent_id, created_by)
     VALUES ($1, $2, $3, $4, 'consent', gen_random_uuid(), $5)`,
    [ids.tenant, ids.school, ids.trip, learner(n), ids.officer],
  );
  const officer = await writer();
  const driver = await writer();
  const driverPid = (await driver.query('SELECT pg_backend_pid() AS pid'))
    .rows[0].pid;
  try {
    // The officer's end takes the seat lock the custody trigger also takes.
    await officer.query('BEGIN');
    await officer.query(
      `SELECT id FROM public.transport_trip_assignments
       WHERE tenant_id = $1 AND student_id = $2 FOR UPDATE`,
      [ids.tenant, learner(n)],
    );
    await officer.query(
      `UPDATE public.transport_trip_assignments
       SET status = 'ended', ended_at = now()
       WHERE tenant_id = $1 AND student_id = $2`,
      [ids.tenant, learner(n)],
    );
    await driver.query('BEGIN');
    const boarding = insertEvent(driver, n, 1, 'boarded', ids.driverA).then(
      () => ({ ok: true }),
      (error) => ({ ok: false, message: error.message }),
    );
    assert.equal(await waitUntilBlocked(driverPid), true);
    await officer.query('COMMIT');
    const outcome = await boarding;
    await driver.query('ROLLBACK');
    assert.equal(outcome.ok, false);
    assert.match(outcome.message, /requires a current assignment/);
    assert.deepEqual(await eventKinds(n), []);
  } finally {
    await officer.query('ROLLBACK').catch(() => undefined);
    await driver.query('ROLLBACK').catch(() => undefined);
    await officer.end();
    await driver.end();
  }
});

test('a hundred simultaneous mixed captures never produce two custody changes', async () => {
  const learners = Array.from({ length: 20 }, (_, index) => 100 + index);
  for (const n of learners) await boardedLearner(n);
  const sessions = await Promise.all(
    Array.from({ length: 5 }, () => writer()),
  );
  try {
    // Every session walks the same learners at the same time, so each learner
    // is contended by five concurrent captures: release, uncertain, release...
    await Promise.all(
      sessions.map(async (session, index) => {
        for (const n of learners) {
          await insertEvent(
            session,
            n,
            index + 1,
            index % 2 === 0 ? 'alighted' : 'uncertain',
            index % 2 === 0 ? ids.driverA : ids.driverB,
          ).catch(() => undefined);
        }
      }),
    );
    for (const n of learners) {
      const kinds = await eventKinds(n);
      const handovers = kinds.filter((kind) =>
        ['alighted', 'uncertain'].includes(kind),
      );
      assert.equal(
        handovers.length,
        1,
        `learner ${n}: expected one handover event, saw ${kinds.join(',')}`,
      );
    }
  } finally {
    await Promise.all(sessions.map((session) => session.end()));
  }
});

const authorityRow = {
  student: learner(300),
  guardian: 'guardian-lock-1',
  other: 'guardian-lock-2',
};

async function seedAuthorities() {
  await admin.query(
    `INSERT INTO public.students (id, tenant_id, organization_id)
     VALUES ($1, $2, $3)`,
    [authorityRow.student, ids.tenant, ids.school],
  );
  for (const ref of [authorityRow.guardian, authorityRow.other]) {
    await admin.query(
      `INSERT INTO public.transport_handover_authorities
         (tenant_id, organization_id, student_id, recipient_ref, valid_from,
          created_by)
       VALUES ($1, $2, $3, $4, now() - interval '1 day', $5)`,
      [ids.tenant, ids.school, authorityRow.student, ref, ids.officer],
    );
  }
}

const revoke = (connection, ref) =>
  connection.query(
    `UPDATE public.transport_handover_authorities SET revoked_at = now()
     WHERE tenant_id = $1 AND student_id = $2 AND recipient_ref = $3`,
    [ids.tenant, authorityRow.student, ref],
  );

const lockValues = [ids.tenant, ids.school, authorityRow.student];

// A revoked authority can never be reopened (the guard allows revoked_at only
// NULL -> a time), so a test that needs an unrevoked grant seeds a new learner.
async function reseedAuthorities(n) {
  authorityRow.student = learner(n);
  lockValues[2] = authorityRow.student;
  await seedAuthorities();
}

test('the authority FOR SHARE lock makes a concurrent revoker wait for the custody write', async () => {
  await seedAuthorities();
  const custody = await writer();
  const revoker = await writer();
  const revokerPid = (await revoker.query('SELECT pg_backend_pid() AS pid'))
    .rows[0].pid;
  try {
    await custody.query('BEGIN');
    const locked = await custody.query(authorityLock, [
      ...lockValues,
      authorityRow.guardian,
    ]);
    assert.equal(locked.rowCount, 1, 'only the named recipient row is locked');
    await revoker.query('BEGIN');
    const pending = revoke(revoker, authorityRow.guardian).then(
      () => ({ ok: true }),
      (error) => ({ ok: false, message: error.message }),
    );
    assert.equal(
      await waitUntilBlocked(revokerPid),
      true,
      'the revoker must wait for the lock holder',
    );
    // While blocked, the release still reads the authority as unrevoked.
    const during = await custody.query(
      `SELECT revoked_at FROM public.transport_handover_authorities
       WHERE tenant_id = $1 AND student_id = $2 AND recipient_ref = $3`,
      [ids.tenant, authorityRow.student, authorityRow.guardian],
    );
    assert.equal(during.rows[0].revoked_at, null);
    await custody.query('COMMIT');
    assert.deepEqual(await pending, { ok: true });
    await revoker.query('COMMIT');
  } finally {
    await custody.query('ROLLBACK').catch(() => undefined);
    await revoker.query('ROLLBACK').catch(() => undefined);
    await custody.end();
    await revoker.end();
  }
});

test('a revocation that commits first is visible to the re-read under the lock', async () => {
  await reseedAuthorities(301);
  const revoker = await writer();
  const custody = await writer();
  const custodyPid = (await custody.query('SELECT pg_backend_pid() AS pid'))
    .rows[0].pid;
  try {
    await revoker.query('BEGIN');
    await revoke(revoker, authorityRow.guardian);
    await custody.query('BEGIN');
    const pending = custody.query(authorityLock, [
      ...lockValues,
      authorityRow.guardian,
    ]);
    assert.equal(await waitUntilBlocked(custodyPid), true);
    await revoker.query('COMMIT');
    await pending;
    const reread = await custody.query(
      `SELECT revoked_at FROM public.transport_handover_authorities
       WHERE tenant_id = $1 AND student_id = $2 AND recipient_ref = $3`,
      [ids.tenant, authorityRow.student, authorityRow.guardian],
    );
    assert.notEqual(reread.rows[0].revoked_at, null, 'READ COMMITTED sees the revocation');
    await custody.query('COMMIT');
  } finally {
    await revoker.query('ROLLBACK').catch(() => undefined);
    await custody.query('ROLLBACK').catch(() => undefined);
    await revoker.end();
    await custody.end();
  }
});

test('the recipient clause narrows the lock; the boarding form locks every authority of the learner', async () => {
  await reseedAuthorities(302);
  const holder = await writer();
  const other = await writer();
  const otherPid = (await other.query('SELECT pg_backend_pid() AS pid')).rows[0]
    .pid;
  try {
    await holder.query('BEGIN');
    await holder.query(authorityLock, [...lockValues, authorityRow.guardian]);
    await other.query('BEGIN');
    // A different recipient's row is not locked: this revocation does not wait.
    await revoke(other, authorityRow.other);
    await other.query('COMMIT');
    await holder.query('COMMIT');

    await holder.query('BEGIN');
    const all = await holder.query(authorityLockAllRecipients, lockValues);
    assert.equal(all.rowCount, 2);
    await other.query('BEGIN');
    // The other recipient is already revoked (and can never be revoked twice);
    // the named recipient's row is still open and held by the boarding form.
    const pending = revoke(other, authorityRow.guardian).then(() => ({ ok: true }));
    assert.equal(await waitUntilBlocked(otherPid), true);
    await holder.query('COMMIT');
    assert.deepEqual(await pending, { ok: true });
    await other.query('COMMIT');
  } finally {
    await holder.query('ROLLBACK').catch(() => undefined);
    await other.query('ROLLBACK').catch(() => undefined);
    await holder.end();
    await other.end();
  }
});

/**
 * Two sessions, both inside a transaction. A runs `actA` and holds its
 * transaction open; B then runs `actB`, which must block on A. A commits, and
 * B's outcome (success or the refusal code) is returned. `blocked` reports
 * whether B really waited on a lock.
 */
async function contend(actA, actB) {
  const a = await writer();
  const b = await writer();
  const bPid = (await b.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  try {
    await a.query('BEGIN');
    await actA(a);
    await b.query('BEGIN');
    const pending = actB(b).then(
      () => ({ ok: true }),
      (error) => ({ ok: false, code: error.code, message: error.message }),
    );
    const blocked = await waitUntilBlocked(bPid);
    await a.query('COMMIT');
    const outcome = await pending;
    await b.query(outcome.ok ? 'COMMIT' : 'ROLLBACK');
    return { blocked, outcome };
  } finally {
    await a.query('ROLLBACK').catch(() => undefined);
    await b.query('ROLLBACK').catch(() => undefined);
    await a.end();
    await b.end();
  }
}

const uuidOf = (group, n) =>
  `${group}000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

async function seedIncident(n) {
  const id = uuidOf('90', n);
  await admin.query(
    `INSERT INTO public.transport_incidents
       (id, tenant_id, organization_id, trip_id, kind, recorded_by, captured_at)
     VALUES ($1, $2, $3, $4, 'medical', $5, now())`,
    [id, ids.tenant, ids.school, ids.trip, ids.driverA],
  );
  return id;
}

const escalate = (connection, incident, intent) =>
  connection.query(
    `INSERT INTO public.transport_incident_escalations
       (tenant_id, organization_id, incident_id, escalated_by, authority_class,
        reason, intent_id)
     VALUES ($1, $2, $3, $4, 'emergency_services', 'child unwell', $5)`,
    [ids.tenant, ids.school, incident, ids.officer, intent],
  );

const escalationCount = async (incident) =>
  (
    await admin.query(
      `SELECT count(*)::int AS count FROM public.transport_incident_escalations
       WHERE tenant_id = $1 AND incident_id = $2`,
      [ids.tenant, incident],
    )
  ).rows[0].count;

test('two sessions escalating one incident under different intents leave exactly one escalation', async () => {
  const incident = await seedIncident(1);
  const result = await contend(
    (a) => escalate(a, incident, uuidOf('a0', 1)),
    (b) => escalate(b, incident, uuidOf('a0', 2)),
  );
  assert.equal(result.blocked, true, 'the second escalation waits on the first unique key');
  assert.equal(result.outcome.ok, false);
  assert.equal(result.outcome.code, '23505');
  assert.match(result.outcome.message, /transport_incident_escalations_incident_key/);
  assert.equal(await escalationCount(incident), 1);
});

test('two sessions escalating one incident under the same intent leave exactly one escalation', async () => {
  const incident = await seedIncident(2);
  const intent = uuidOf('a0', 3);
  const result = await contend(
    (a) => escalate(a, incident, intent),
    (b) => escalate(b, incident, intent),
  );
  assert.equal(result.blocked, true);
  assert.equal(result.outcome.ok, false);
  assert.equal(result.outcome.code, '23505');
  assert.equal(await escalationCount(incident), 1);
});

test('an escalation that rolls back releases the waiting session to escalate', async () => {
  const incident = await seedIncident(3);
  const a = await writer();
  const b = await writer();
  const bPid = (await b.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
  try {
    await a.query('BEGIN');
    await escalate(a, incident, uuidOf('a0', 4));
    await b.query('BEGIN');
    const pending = escalate(b, incident, uuidOf('a0', 5)).then(() => ({ ok: true }));
    assert.equal(await waitUntilBlocked(bPid), true);
    await a.query('ROLLBACK');
    assert.deepEqual(await pending, { ok: true });
    await b.query('COMMIT');
    assert.equal(await escalationCount(incident), 1);
  } finally {
    await a.query('ROLLBACK').catch(() => undefined);
    await b.query('ROLLBACK').catch(() => undefined);
    await a.end();
    await b.end();
  }
});

async function seedSeat(n, status = 'assigned') {
  await admin.query(
    `INSERT INTO public.students (id, tenant_id, organization_id)
     VALUES ($1, $2, $3)`,
    [learner(n), ids.tenant, ids.school],
  );
  const seat = await admin.query(
    `INSERT INTO public.transport_trip_assignments
       (tenant_id, organization_id, trip_id, student_id, consent_ref,
        intent_id, created_by, status, ended_at)
     VALUES ($1, $2, $3, $4, 'consent', gen_random_uuid(), $5, $6::varchar,
             CASE WHEN $6::varchar = 'ended' THEN now() END)
     RETURNING id`,
    [ids.tenant, ids.school, ids.trip, learner(n), ids.officer, status],
  );
  return seat.rows[0].id;
}

const assignSeat = (connection, n, intent) =>
  connection.query(
    `INSERT INTO public.transport_trip_assignments
       (tenant_id, organization_id, trip_id, student_id, consent_ref,
        intent_id, created_by)
     VALUES ($1, $2, $3, $4, 'consent', $5, $6)`,
    [ids.tenant, ids.school, ids.trip, learner(n), intent, ids.officer],
  );

const reseat = async (connection, seat, intent) => {
  await connection.query(
    `UPDATE public.transport_trip_assignments
     SET status = 'assigned', ended_at = NULL, updated_at = now()
     WHERE tenant_id = $1 AND id = $2`,
    [ids.tenant, seat],
  );
  await connection.query(
    `INSERT INTO public.transport_trip_assignment_intents
       (tenant_id, organization_id, assignment_id, intent_id, consent_ref)
     VALUES ($1, $2, $3, $4, 'consent')`,
    [ids.tenant, ids.school, seat, intent],
  );
};

const intentCount = async (seat) =>
  (
    await admin.query(
      `SELECT count(*)::int AS count FROM public.transport_trip_assignment_intents
       WHERE tenant_id = $1 AND assignment_id = $2`,
      [ids.tenant, seat],
    )
  ).rows[0].count;

test('two sessions seating one learner on one trip under different intents leave exactly one seat', async () => {
  const n = 400;
  await admin.query(
    `INSERT INTO public.students (id, tenant_id, organization_id)
     VALUES ($1, $2, $3)`,
    [learner(n), ids.tenant, ids.school],
  );
  const result = await contend(
    (a) => assignSeat(a, n, uuidOf('b0', 1)),
    (b) => assignSeat(b, n, uuidOf('b0', 2)),
  );
  assert.equal(result.blocked, true);
  assert.equal(result.outcome.ok, false);
  assert.equal(result.outcome.code, '23505');
  assert.match(result.outcome.message, /transport_trip_assignments_trip_student_key/);
  const seats = await admin.query(
    `SELECT count(*)::int AS count FROM public.transport_trip_assignments
     WHERE tenant_id = $1 AND trip_id = $2 AND student_id = $3`,
    [ids.tenant, ids.trip, learner(n)],
  );
  assert.equal(seats.rows[0].count, 1);
});

test('two sessions re-seating one ended seat under the same intent record exactly one intent', async () => {
  const seat = await seedSeat(401, 'ended');
  const intent = uuidOf('b0', 3);
  const result = await contend(
    (a) => reseat(a, seat, intent),
    (b) => reseat(b, seat, intent),
  );
  assert.equal(result.blocked, true, 'the second re-seat waits on the seat row lock');
  assert.equal(result.outcome.ok, false);
  assert.equal(result.outcome.code, '23505');
  assert.match(result.outcome.message, /transport_trip_assignment_intents_intent_key/);
  assert.equal(await intentCount(seat), 1);
});

test('re-seating one ended seat under different intents is serialised by the seat row lock', async () => {
  const seat = await seedSeat(402, 'ended');
  const result = await contend(
    (a) => reseat(a, seat, uuidOf('b0', 4)),
    (b) => reseat(b, seat, uuidOf('b0', 5)),
  );
  // The schema guarantees only this: the second re-seat cannot run until the
  // first commits. It defines NO unique key limiting a seat to one re-seat
  // intent, so the application must decide the second one after the wait.
  assert.equal(result.blocked, true, 'the second re-seat waits on the seat row lock');
  assert.equal(result.outcome.ok, true);
});

// The statement Prisma emits for db.transport_vehicle_evidence.upsert
// (transport-vehicle-records.helper.ts): INSERT ... ON CONFLICT DO UPDATE.
const upsertEvidence = (connection, intent, reference) =>
  connection.query(
    `INSERT INTO "public"."transport_vehicle_evidence"
       ("id", "tenant_id", "organization_id", "vehicle_id", "kind",
        "expires_at", "reference", "recorded_by", "intent_id", "updated_at")
     VALUES ($1, $2, $3, $4, 'insurance', NULL, $5, $6, $7, now())
     ON CONFLICT ("tenant_id", "vehicle_id", "kind") DO UPDATE SET
       "expires_at" = EXCLUDED."expires_at",
       "reference" = EXCLUDED."reference",
       "recorded_by" = EXCLUDED."recorded_by",
       "intent_id" = EXCLUDED."intent_id",
       "updated_at" = EXCLUDED."updated_at"`,
    [randomUUID(), ids.tenant, ids.school, ids.vehicle, reference, ids.officer, intent],
  );

test('replacing vehicle evidence through INSERT ... ON CONFLICT DO UPDATE records exactly one history row per write', async () => {
  const db = await writer();
  try {
    const [first, second, third] = [randomUUID(), randomUUID(), randomUUID()];
    await upsertEvidence(db, first, 'policy-1');
    await upsertEvidence(db, second, 'policy-2');
    await upsertEvidence(db, third, 'policy-3');
    const live = await admin.query(
      `SELECT reference, intent_id FROM public.transport_vehicle_evidence
       WHERE tenant_id = $1 AND vehicle_id = $2 AND kind = 'insurance'`,
      [ids.tenant, ids.vehicle],
    );
    assert.deepEqual(live.rows, [{ reference: 'policy-3', intent_id: third }]);
    const history = await admin.query(
      `SELECT reference, intent_id FROM public.transport_vehicle_evidence_history
       WHERE tenant_id = $1 AND vehicle_id = $2 AND kind = 'insurance'
       ORDER BY recorded_at, reference`,
      [ids.tenant, ids.vehicle],
    );
    assert.equal(history.rowCount, 3);
    assert.deepEqual(
      history.rows.map((row) => row.intent_id).sort(),
      [first, second, third].sort(),
    );
    // A replay of an applied intent is still refused: the history's unique key
    // is the replay barrier, and the rolled-back write leaves nothing behind.
    const replay = await upsertEvidence(db, first, 'policy-stale').then(
      () => null,
      (error) => error.code,
    );
    // The guard passes (the live intent differs); the AFTER history insert hits
    // the unique (tenant_id, intent_id) key.
    assert.equal(replay, '23505', 'replay of an applied intent is a unique violation');
    const after = await admin.query(
      `SELECT count(*)::int AS count FROM public.transport_vehicle_evidence_history
       WHERE tenant_id = $1 AND vehicle_id = $2 AND kind = 'insurance'`,
      [ids.tenant, ids.vehicle],
    );
    assert.equal(after.rows[0].count, 3);
  } finally {
    await db.end();
  }
});

const RETAINED_TABLES = [
  'transport_route_versions',
  'transport_vehicle_evidence',
  'transport_vehicle_evidence_history',
  'transport_vehicle_write_intents',
  'transport_trip_assignments',
  'transport_trip_assignment_intents',
  'transport_handover_authorities',
  'transport_custody_events',
  'transport_incidents',
  'transport_incident_escalations',
];

const countRows = async (table) =>
  (await admin.query(`SELECT count(*)::int AS count FROM public.${table}`)).rows[0].count;

test('append-only means immune to TRUNCATE: service_role lacks it and the table owner is stopped by a trigger', async () => {
  const db = await writer();
  try {
    // Self-sufficient: seed a custody event here instead of relying on earlier
    // tests having filled the ledger (this test must pass when run alone).
    await boardedLearner(990);
    for (const table of RETAINED_TABLES) {
      const before = await countRows(table);
      const forbidden = await db
        .query(`TRUNCATE TABLE public.${table} CASCADE`)
        .then(() => null, (error) => error.code);
      assert.equal(forbidden, '42501', `service_role must not TRUNCATE ${table}`);
      const ownerRefused = await admin
        .query(`TRUNCATE TABLE public.${table} CASCADE`)
        .then(() => null, (error) => error.code);
      assert.equal(ownerRefused, '23514', `the owner must not TRUNCATE ${table}`);
      assert.equal(await countRows(table), before, `${table} keeps its rows`);
    }
    assert.ok(
      (await countRows('transport_custody_events')) > 0,
      'the proof truncated a non-empty ledger',
    );
  } finally {
    await db.end();
  }
});

test('service_role cannot forge, edit or delete the evidence history, only read it', async () => {
  const db = await writer();
  try {
    const attempts = {
      insert: `INSERT INTO public.transport_vehicle_evidence_history
        (tenant_id, organization_id, vehicle_id, kind, reference, recorded_by, intent_id)
        VALUES ('${ids.tenant}', '${ids.school}', '${ids.vehicle}', 'insurance',
                'forged', '${ids.officer}', '${randomUUID()}')`,
      update: `UPDATE public.transport_vehicle_evidence_history SET reference = 'forged'`,
      delete: 'DELETE FROM public.transport_vehicle_evidence_history',
    };
    for (const [name, statement] of Object.entries(attempts)) {
      const code = await db.query(statement).then(() => null, (error) => error.code);
      assert.equal(code, '42501', `service_role must not ${name} the history`);
    }
    const read = await db.query(
      'SELECT count(*)::int AS count FROM public.transport_vehicle_evidence_history',
    );
    assert.ok(read.rows[0].count > 0, 'service_role still reads the history');
    assert.equal(
      (await admin.query(
        `SELECT count(*)::int AS count FROM public.transport_vehicle_evidence_history
         WHERE reference = 'forged'`,
      )).rows[0].count,
      0,
    );
  } finally {
    await db.end();
  }
});
