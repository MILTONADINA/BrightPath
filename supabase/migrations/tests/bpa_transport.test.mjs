// Clauses: INV-CONC-001 (the database serializes custody writes) and INV-VERIFY-002
// (this file is pinned by the scripts/run-migration-regression-gate.sh floors).
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test, { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * BPA-TRANSPORT (feature 38) migration regression: the enforcement layer that
 * sits BELOW the application. Custody-grade guarantees - append-only events,
 * the custody state machine, one outcome per learner and trip, per-tenant
 * client uuids, same-school composite foreign keys, RLS with no browser access
 * - are asserted here against the exact migration, so a regression in the SQL
 * cannot hide behind application tests that run on an in-memory double.
 *
 * PGlite is a single connection, so the two-session interleaving of custody
 * writes is proved separately against a real server
 * (bpa_transport.postgres.test.mjs).
 */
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
const baseSchema = await readFile(
  join(here, 'fixtures', 'bpa_transport_base_schema.sql'),
  'utf8',
);

const uuid = (kind, n) =>
  `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ids = {
  tenantA: uuid(1, 1),
  tenantB: uuid(1, 2),
  schoolA1: uuid(2, 1),
  schoolA2: uuid(2, 2),
  schoolB: uuid(2, 3),
  vehicleA1: uuid(3, 1),
  vehicleA2: uuid(3, 2),
  vehicleB: uuid(3, 3),
  routeA1: uuid(4, 1),
  routeA1b: uuid(4, 2),
  tripA1: uuid(5, 1),
  tripB: uuid(5, 2),
  officer: uuid(6, 1),
  driver: uuid(6, 2),
  otherDriver: uuid(6, 3),
};

let db;
let counter = 100;
const next = () => (counter += 1);

const code = async (promise) => {
  try {
    await promise;
    return 'OK';
  } catch (error) {
    return error.code ?? `NOCODE:${error.message}`;
  }
};
const message = async (promise) => {
  try {
    await promise;
    return '';
  } catch (error) {
    return error.message;
  }
};

async function seedLegacyTrip(target = db) {
  // A trip written by the previous application, before the migration exists.
  await target.exec(`
    INSERT INTO public.tenants (id) VALUES ('${ids.tenantA}'), ('${ids.tenantB}');
    INSERT INTO public.organizations (id, tenant_id) VALUES
      ('${ids.schoolA1}', '${ids.tenantA}'), ('${ids.schoolA2}', '${ids.tenantA}'),
      ('${ids.schoolB}', '${ids.tenantB}');
    INSERT INTO public.transport_vehicles (id, tenant_id, organization_id, capacity) VALUES
      ('${ids.vehicleA1}', '${ids.tenantA}', '${ids.schoolA1}', 40),
      ('${ids.vehicleA2}', '${ids.tenantA}', '${ids.schoolA2}', 40),
      ('${ids.vehicleB}', '${ids.tenantB}', '${ids.schoolB}', 40);
    INSERT INTO public.transport_routes (id, tenant_id, organization_id) VALUES
      ('${ids.routeA1}', '${ids.tenantA}', '${ids.schoolA1}'),
      ('${ids.routeA1b}', '${ids.tenantA}', '${ids.schoolA1}');
    INSERT INTO public.transport_trips (id, tenant_id, vehicle_id, route_id, trip_date)
      VALUES ('${ids.tripA1}', '${ids.tenantA}', '${ids.vehicleA1}', '${ids.routeA1}', '2026-10-12');
  `);
}

before(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
  `);
  await db.exec(baseSchema);
  await seedLegacyTrip();
  await db.exec(migration);
  for (const followUp of followUpMigrations) await db.exec(followUp);
  await db.exec(`
    INSERT INTO public.transport_trips (id, tenant_id, vehicle_id, trip_date)
      VALUES ('${ids.tripB}', '${ids.tenantB}', '${ids.vehicleB}', '2026-10-12');
  `);
});
after(async () => {
  await db?.close();
});

/** A learner of school A1 with a current seat on trip A1. */
async function seat(status = 'assigned', { tenant = ids.tenantA, school = ids.schoolA1, trip = ids.tripA1 } = {}) {
  const n = next();
  const student = uuid(7, n);
  await db.query(
    `INSERT INTO public.students (id, tenant_id, organization_id) VALUES ($1, $2, $3)`,
    [student, tenant, school],
  );
  await db.query(
    `INSERT INTO public.transport_trip_assignments
       (tenant_id, organization_id, trip_id, student_id, consent_ref, status,
        intent_id, created_by, ended_at)
     VALUES ($1, $2, $3, $4, 'consent', $5::varchar, gen_random_uuid(), $6,
             CASE WHEN $5::varchar = 'assigned' THEN NULL ELSE now() END)`,
    [tenant, school, trip, student, status, ids.officer],
  );
  return student;
}

const event = (student, kind, extra = {}) => {
  const row = {
    id: uuid(8, next()),
    tenant: ids.tenantA,
    school: ids.schoolA1,
    trip: ids.tripA1,
    by: ids.driver,
    recipient: kind === 'alighted' ? 'guardian-ref' : null,
    verification: kind === 'alighted' ? 'id-check' : null,
    resolves: null,
    reason: null,
    located: false,
    label: null,
    ...extra,
  };
  return db.query(
    `INSERT INTO public.transport_custody_events
       (id, tenant_id, organization_id, trip_id, student_id, kind, recorded_by,
        recipient_ref, verification_ref, resolves_event_id, reason, captured_at,
        location_present, stop_label)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, now(), $12, $13)
     RETURNING id`,
    [
      row.id, row.tenant, row.school, row.trip, student, kind, row.by,
      row.recipient, row.verification, row.resolves, row.reason, row.located,
      row.label,
    ],
  );
};

const kinds = async (student) =>
  (
    await db.query(
      `SELECT kind FROM public.transport_custody_events
       WHERE student_id = $1 ORDER BY kind`,
      [student],
    )
  ).rows.map((row) => row.kind);

const incident = (id, { tenant = ids.tenantA, school = ids.schoolA1, trip = ids.tripA1, student = null } = {}) =>
  db.query(
    `INSERT INTO public.transport_incidents
       (id, tenant_id, organization_id, trip_id, student_id, kind, recorded_by,
        captured_at)
     VALUES ($1, $2, $3, $4, $5, 'breakdown', $6, now())`,
    [id, tenant, school, trip, student, ids.driver],
  );

test('the migration backfills legacy trips with the school of their vehicle and derives it on insert', async () => {
  const legacy = await db.query(
    `SELECT organization_id, route_version_id FROM public.transport_trips WHERE id = $1`,
    [ids.tripA1],
  );
  assert.equal(legacy.rows[0].organization_id, ids.schoolA1);
  assert.equal(legacy.rows[0].route_version_id, null);
  // An application written before the migration inserts no organization_id.
  const derived = uuid(5, 90);
  await db.query(
    `INSERT INTO public.transport_trips (id, tenant_id, vehicle_id, trip_date)
     VALUES ($1, $2, $3, '2026-10-13')`,
    [derived, ids.tenantA, ids.vehicleA2],
  );
  const row = await db.query(
    `SELECT organization_id FROM public.transport_trips WHERE id = $1`,
    [derived],
  );
  assert.equal(row.rows[0].organization_id, ids.schoolA2);
});

test('a trip intent id is unique per tenant, carries its payload digest, and legacy trips without an intent never collide', async () => {
  const insert = (id, tenant, vehicle, intent, digest = intent ? 'digest' : null) =>
    db.query(
      `INSERT INTO public.transport_trips
         (id, tenant_id, vehicle_id, trip_date, intent_id, intent_digest)
       VALUES ($1, $2, $3, '2026-10-15', $4, $5)`,
      [id, tenant, vehicle, intent, digest],
    );
  const intent = uuid(5, 95);
  await insert(uuid(5, 93), ids.tenantA, ids.vehicleA1, intent);
  assert.equal(
    await code(insert(uuid(5, 94), ids.tenantA, ids.vehicleA1, intent)),
    '23505',
    'the same intent twice in one tenant',
  );
  assert.equal(
    await code(insert(uuid(5, 98), ids.tenantA, ids.vehicleA1, uuid(5, 99), null)),
    '23514',
    'an intent without the digest of its payload',
  );
  assert.equal(
    await code(insert(uuid(5, 100), ids.tenantA, ids.vehicleA1, null, 'digest')),
    '23514',
    'a digest without an intent',
  );
  // Rows written before the migration (or by the previous application) have
  // no intent; NULLs never collide.
  await insert(uuid(5, 96), ids.tenantA, ids.vehicleA1, null);
  await insert(uuid(5, 97), ids.tenantA, ids.vehicleA1, null);
});

test('a trip cannot name another school, another tenant vehicle or a foreign route version', async () => {
  const insert = (id, vehicle, tenant, org = null, version = null, route = null) =>
    db.query(
      `INSERT INTO public.transport_trips
         (id, tenant_id, vehicle_id, organization_id, route_version_id, route_id, trip_date)
       VALUES ($1, $2, $3, $4, $5, $6, '2026-10-14')`,
      [id, tenant, vehicle, org, version, route],
    );
  assert.equal(
    await code(insert(uuid(5, 91), ids.vehicleA1, ids.tenantA, ids.schoolA2)),
    '23514',
    'a trip school that differs from its vehicle school',
  );
  assert.equal(
    await code(insert(uuid(5, 92), ids.vehicleB, ids.tenantA)),
    '23503',
    'a vehicle of another tenant',
  );
  // A route version belongs to ONE route: a trip pointed at another route is refused.
  const version = uuid(9, next());
  await db.query(
    `INSERT INTO public.transport_route_versions
       (id, tenant_id, organization_id, route_id, version, stops, published_by, intent_id)
     VALUES ($1, $2, $3, $4, 1, '[{"order":1,"label":"Gate"}]', $5, gen_random_uuid())`,
    [version, ids.tenantA, ids.schoolA1, ids.routeA1, ids.officer],
  );
  assert.equal(
    await code(insert(uuid(5, 93), ids.vehicleA1, ids.tenantA, null, version, ids.routeA1b)),
    '23514',
    'a trip repointed at a route that does not own its version',
  );
  assert.equal(
    await code(insert(uuid(5, 94), ids.vehicleA1, ids.tenantA, null, version, ids.routeA1)),
    'OK',
  );
});

test('route versions are immutable and numbered once per route', async () => {
  const [row] = (
    await db.query(`SELECT id, version FROM public.transport_route_versions LIMIT 1`)
  ).rows;
  assert.equal(
    await code(db.query(`UPDATE public.transport_route_versions SET version = 9 WHERE id = $1`, [row.id])),
    '23514',
  );
  assert.equal(
    await code(db.query(`DELETE FROM public.transport_route_versions WHERE id = $1`, [row.id])),
    '23514',
  );
  assert.equal(
    await code(
      db.query(
        `INSERT INTO public.transport_route_versions
           (tenant_id, organization_id, route_id, version, stops, published_by, intent_id)
         VALUES ($1, $2, $3, $4, '[{"order":1}]', $5, gen_random_uuid())`,
        [ids.tenantA, ids.schoolA1, ids.routeA1, row.version, ids.officer],
      ),
    ),
    '23505',
    'the same version number twice for one route',
  );
  assert.equal(
    await code(
      db.query(
        `INSERT INTO public.transport_route_versions
           (tenant_id, organization_id, route_id, version, stops, published_by, intent_id)
         VALUES ($1, $2, $3, 7, '[]', $4, gen_random_uuid())`,
        [ids.tenantA, ids.schoolA1, ids.routeA1, ids.officer],
      ),
    ),
    '23514',
    'a published version holds at least one stop',
  );
});

test('custody events are append-only; deletion needs the retention opt-in', async () => {
  const student = await seat();
  const { rows } = await event(student, 'boarded');
  const id = rows[0].id;
  assert.equal(
    await code(db.query(`UPDATE public.transport_custody_events SET kind = 'alighted' WHERE id = $1`, [id])),
    '23514',
  );
  assert.equal(
    await code(db.query(`DELETE FROM public.transport_custody_events WHERE id = $1`, [id])),
    '23514',
  );
  // No session setting opens a purge path: a service_role transaction could set
  // it. The retention job (LB-08) must ship its own reviewed migration.
  await db.exec(`BEGIN; SET LOCAL brightpath.transport_retention_purge = 'on';`);
  assert.equal(
    await code(db.query(`DELETE FROM public.transport_custody_events WHERE id = $1`, [id])),
    '23514',
    'the old purge setting is not a bypass',
  );
  await db.exec('ROLLBACK');
  assert.deepEqual(await kinds(student), ['boarded']);
});

test('the custody state machine: nothing is released without boarding, once, and never over an uncertain handover', async () => {
  const early = await seat();
  assert.equal(await code(event(early, 'alighted')), '23514', 'release before boarding');
  assert.equal(await code(event(early, 'uncertain')), '23514', 'uncertain before boarding');

  const student = await seat();
  await event(student, 'boarded');
  assert.equal(await code(event(student, 'boarded')), '23505', 'a second boarding of one learner and trip');
  await event(student, 'alighted');
  assert.equal(await code(event(student, 'alighted')), '23514', 'a second release');
  assert.match(
    await message(event(student, 'uncertain')),
    /already handed over/,
    'an uncertain report after a release is refused, never stacked on it',
  );
  assert.deepEqual(await kinds(student), ['alighted', 'boarded']);

  const doubtful = await seat();
  await event(doubtful, 'boarded');
  await event(doubtful, 'uncertain');
  assert.equal(await code(event(doubtful, 'uncertain')), '23505', 'the same report twice');
  assert.match(
    await message(event(doubtful, 'alighted')),
    /only cleared by a resolution/,
    'neither a retry nor a sync releases over an uncertain handover',
  );
  assert.deepEqual(await kinds(doubtful), ['boarded', 'uncertain']);
});

test('only a different named human resolves an uncertain handover, once, for the right learner', async () => {
  const student = await seat();
  await event(student, 'boarded');
  const { rows } = await event(student, 'uncertain', { by: ids.driver });
  const uncertain = rows[0].id;
  const resolution = (by, resolves, reason = 'ID checked') =>
    event(student, 'uncertain_resolved', {
      by,
      resolves,
      reason,
      verification: 'id-check-2',
    });
  assert.equal(await code(resolution(ids.driver, uncertain)), '23514', 'the recorder resolving their own report');
  assert.equal(await code(resolution(ids.officer, uuid(8, 9999))), '23514', 'resolving an event that does not exist');
  assert.equal(await code(resolution(ids.officer, uncertain, '  ')), '23514', 'a resolution without a reason');

  const other = await seat();
  await event(other, 'boarded');
  const { rows: foreign } = await event(other, 'uncertain');
  assert.equal(
    await code(resolution(ids.officer, foreign[0].id)),
    '23514',
    "resolving another learner's uncertain handover",
  );

  assert.equal(await code(resolution(ids.officer, uncertain)), 'OK');
  assert.equal(await code(resolution(ids.otherDriver, uncertain)), '23505', 'a second resolution of one handover');
  assert.deepEqual(await kinds(student), ['boarded', 'uncertain', 'uncertain_resolved']);
  // The uncertain event itself is never edited or deleted by a resolution.
  assert.equal(
    await code(db.query(`DELETE FROM public.transport_custody_events WHERE id = $1`, [uncertain])),
    '23514',
  );
});

test('a release names a verified recipient; a location label exists only with a location', async () => {
  const student = await seat();
  await event(student, 'boarded');
  assert.equal(await code(event(student, 'alighted', { recipient: null })), '23514', 'no recipient');
  assert.equal(await code(event(student, 'alighted', { verification: '  ' })), '23514', 'no verification reference');
  const label = await seat();
  assert.equal(await code(event(label, 'boarded', { located: false, label: 'Main gate' })), '23514', 'a stop label without a captured location');
  assert.equal(await code(event(label, 'boarded', { located: true, label: 'Main gate' })), 'OK');
});

test('boarding needs a CURRENT assignment: an ended or cancelled seat cannot board', async () => {
  for (const status of ['ended', 'cancelled']) {
    const student = await seat(status);
    assert.match(
      await message(event(student, 'boarded')),
      /requires a current assignment/,
      `a ${status} assignment`,
    );
  }
  assert.equal(await code(event(uuid(7, 777), 'boarded')), '23514', 'no assignment at all');
});

test('every row stays in one tenant and one school (composite same-scope foreign keys)', async () => {
  const insertAssignment = (tenant, school, trip, student) =>
    db.query(
      `INSERT INTO public.transport_trip_assignments
         (tenant_id, organization_id, trip_id, student_id, consent_ref, intent_id, created_by)
       VALUES ($1, $2, $3, $4, 'c', gen_random_uuid(), $5)`,
      [tenant, school, trip, student, ids.officer],
    );
  const sibling = uuid(7, next());
  await db.query(`INSERT INTO public.students (id, tenant_id, organization_id) VALUES ($1, $2, $3)`, [sibling, ids.tenantA, ids.schoolA2]);
  assert.equal(await code(insertAssignment(ids.tenantA, ids.schoolA1, ids.tripA1, sibling)), '23503', "a sibling school's learner on this school's trip");
  const foreign = uuid(7, next());
  await db.query(`INSERT INTO public.students (id, tenant_id, organization_id) VALUES ($1, $2, $3)`, [foreign, ids.tenantB, ids.schoolB]);
  assert.equal(await code(insertAssignment(ids.tenantA, ids.schoolA1, ids.tripA1, foreign)), '23503', "another tenant's learner");
  assert.equal(await code(insertAssignment(ids.tenantA, ids.schoolA1, ids.tripB, sibling)), '23503', "another tenant's trip");

  const student = await seat();
  await event(student, 'boarded');
  assert.equal(
    await code(event(student, 'uncertain', { school: ids.schoolA2 })),
    '23503',
    'an event that claims another school than its trip',
  );
  assert.equal(
    await code(incident(uuid(10, next()), { student: sibling })),
    '23503',
    'an incident naming a learner of another school',
  );
  assert.equal(
    await code(incident(uuid(10, next()), { trip: ids.tripB })),
    '23503',
    "an incident on another tenant's trip",
  );
});

test('client uuids are unique per tenant, never globally: a reused uuid neither collides nor reveals', async () => {
  const sharedEvent = uuid(8, 9001);
  const a = await seat();
  const b = await seat('assigned', { tenant: ids.tenantB, school: ids.schoolB, trip: ids.tripB });
  await event(a, 'boarded', { id: sharedEvent });
  assert.equal(
    await code(event(b, 'boarded', { id: sharedEvent, tenant: ids.tenantB, school: ids.schoolB, trip: ids.tripB })),
    'OK',
    "another tenant's use of the same client uuid is independent",
  );
  const c = await seat();
  assert.equal(await code(event(c, 'boarded', { id: sharedEvent })), '23505', 'the same uuid twice in ONE tenant');

  const sharedIncident = uuid(10, 9002);
  assert.equal(await code(incident(sharedIncident)), 'OK');
  assert.equal(
    await code(incident(sharedIncident, { tenant: ids.tenantB, school: ids.schoolB, trip: ids.tripB })),
    'OK',
    "another tenant's incident with the same uuid",
  );
  assert.equal(await code(incident(sharedIncident)), '23505');
  const keys = await db.query(
    `SELECT conrelid::regclass::text AS tbl, pg_get_constraintdef(oid) AS def
     FROM pg_constraint
     WHERE contype = 'p' AND conrelid IN
       ('public.transport_custody_events'::regclass, 'public.transport_incidents'::regclass)
     ORDER BY 1`,
  );
  assert.deepEqual(keys.rows.map((row) => row.def), [
    'PRIMARY KEY (tenant_id, id)',
    'PRIMARY KEY (tenant_id, id)',
  ]);
});

test('an incident is a report: only escalation none to escalated may change, and an incident is escalated once', async () => {
  const id = uuid(10, next());
  await incident(id);
  assert.equal(
    await code(db.query(`UPDATE public.transport_incidents SET summary = 'edited' WHERE id = $1`, [id])),
    '23514',
  );
  assert.equal(
    await code(db.query(`UPDATE public.transport_incidents SET escalation_state = 'none' WHERE id = $1`, [id])),
    '23514',
    'no step back',
  );
  assert.equal(
    await code(db.query(`UPDATE public.transport_incidents SET escalation_state = 'escalated' WHERE id = $1`, [id])),
    'OK',
  );
  const escalate = (intent) =>
    db.query(
      `INSERT INTO public.transport_incident_escalations
         (tenant_id, organization_id, incident_id, escalated_by, authority_class, reason, intent_id)
       VALUES ($1, $2, $3, $4, 'emergency_services', 'child unwell', $5)`,
      [ids.tenantA, ids.schoolA1, id, ids.officer, intent],
    );
  const first = uuid(11, next());
  assert.equal(await code(escalate(first)), 'OK');
  assert.equal(await code(escalate(first)), '23505', 'the same intent twice');
  assert.equal(
    await code(escalate(uuid(11, next()))),
    '23505',
    'a second escalation of the same incident under another intent id',
  );
  assert.equal(
    await code(db.query(`DELETE FROM public.transport_incident_escalations WHERE incident_id = $1`, [id])),
    '23514',
  );
  assert.equal(await code(db.query(`DELETE FROM public.transport_incidents WHERE id = $1`, [id])), '23514');
});

test('a seat is one per learner and trip, with a consent reference and an intent id', async () => {
  const student = await seat();
  const again = (consent = 'c', status = 'assigned') =>
    db.query(
      `INSERT INTO public.transport_trip_assignments
         (tenant_id, organization_id, trip_id, student_id, consent_ref, status, intent_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, gen_random_uuid(), $7)`,
      [ids.tenantA, ids.schoolA1, ids.tripA1, student, consent, status, ids.officer],
    );
  assert.equal(await code(again()), '23505', 'a second seat for one learner on one trip');
  const other = await seat();
  assert.equal(
    await code(
      db.query(
        `INSERT INTO public.transport_trip_assignments
           (tenant_id, organization_id, trip_id, student_id, consent_ref, intent_id, created_by)
         VALUES ($1, $2, $3, $4, '   ', gen_random_uuid(), $5)`,
        [ids.tenantA, ids.schoolA1, ids.tripA1, other, ids.officer],
      ),
    ),
    '23514',
    'a blank consent reference',
  );
  assert.equal(
    await code(again('c', 'lost')),
    '23514',
    'only assigned, ended or cancelled',
  );
  assert.equal(
    await code(
      db.query(`UPDATE public.transport_trip_assignments SET status = 'lost' WHERE student_id = $1`, [other]),
    ),
    '23514',
  );
});

test('RLS is on for every new table, no policy exists and browser roles hold no privilege', async () => {
  const tables = [
    'transport_route_versions',
    'transport_vehicle_evidence',
    'transport_vehicle_evidence_history',
    'transport_trip_assignments',
    'transport_trip_assignment_intents',
    'transport_handover_authorities',
    'transport_custody_events',
    'transport_incidents',
    'transport_incident_escalations',
  ];
  const rls = await db.query(
    `SELECT c.relname, c.relrowsecurity FROM pg_class c
     JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relname = ANY($1) ORDER BY 1`,
    [tables],
  );
  assert.deepEqual(rls.rows.map((row) => row.relname), [...tables].sort());
  assert.ok(rls.rows.every((row) => row.relrowsecurity === true));
  const policies = await db.query(
    `SELECT count(*)::int AS count FROM pg_policies
     WHERE schemaname = 'public' AND tablename = ANY($1)`,
    [tables],
  );
  assert.equal(policies.rows[0].count, 0);
  for (const table of tables) {
    for (const role of ['anon', 'authenticated']) {
      for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
        const held = await db.query(
          `SELECT has_table_privilege($1, $2, $3) AS held`,
          [role, `public.${table}`, privilege],
        );
        assert.equal(held.rows[0].held, false, `${role} must not ${privilege} ${table}`);
      }
    }
    const server = await db.query(
      `SELECT has_table_privilege('service_role', $1, 'SELECT') AS held`,
      [`public.${table}`],
    );
    assert.equal(server.rows[0].held, true, `service_role reads ${table}`);
  }
  // The trigger functions are not callable by browser roles either.
  for (const fn of [
    'bpa_transport_enforce_custody_transition',
    'bpa_transport_reject_change',
    'bpa_transport_guard_incident_update',
    'bpa_transport_set_trip_scope',
    'bpa_transport_guard_evidence_change',
    'bpa_transport_guard_authority_update',
    'bpa_transport_guard_assignment_update',
    'bpa_transport_guard_vehicle_school',
  ]) {
    for (const role of ['anon', 'authenticated']) {
      const callable = await db.query(
        `SELECT has_function_privilege($1, $2, 'EXECUTE') AS held`,
        [role, `public.${fn}()`],
      );
      assert.equal(callable.rows[0].held, false, `${fn} is not executable by ${role}`);
    }
  }
});

test('service_role cannot forge or change the evidence history, and a seat is never deleted', async () => {
  for (const privilege of ['INSERT', 'UPDATE', 'DELETE']) {
    const held = await db.query(
      `SELECT has_table_privilege('service_role', 'public.transport_vehicle_evidence_history', $1) AS held`,
      [privilege],
    );
    assert.equal(held.rows[0].held, false, `service_role must not ${privilege} the history`);
  }
  const student = await seat();
  assert.equal(
    await code(db.query(`DELETE FROM public.transport_trip_assignments WHERE student_id = $1`, [student])),
    '23514',
  );
});

test('a vehicle write intent is recorded once per tenant, is immutable, names create or update, and service_role can only read and insert it', async () => {
  const digest = 'a'.repeat(64);
  const record = (intent, operation = 'create', tenant = ids.tenantA, school = ids.schoolA1, vehicle = ids.vehicleA1) =>
    db.query(
      `INSERT INTO public.transport_vehicle_write_intents
         (tenant_id, organization_id, vehicle_id, intent_id, operation, request_digest, recorded_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [tenant, school, vehicle, intent, operation, digest, ids.officer],
    );
  const intent = uuid(9, next());
  assert.equal(await code(record(intent)), 'OK');
  assert.equal(await code(record(intent, 'update')), '23505', 'one intent per tenant');
  assert.equal(
    await code(record(uuid(9, next()), 'delete')),
    '23514',
    'the operation is create or update',
  );
  assert.equal(
    await code(record(uuid(9, next()), 'create', ids.tenantA, ids.schoolA2, ids.vehicleA1)),
    '23503',
    'the vehicle must belong to the named school',
  );
  assert.equal(
    await code(
      db.query(
        `UPDATE public.transport_vehicle_write_intents SET request_digest = $1 WHERE intent_id = $2`,
        ['b'.repeat(64), intent],
      ),
    ),
    '23514',
    'a recorded intent cannot change',
  );
  assert.equal(
    await code(db.query(`DELETE FROM public.transport_vehicle_write_intents WHERE intent_id = $1`, [intent])),
    '23514',
    'a recorded intent cannot be deleted',
  );
  const held = async (role, privilege) =>
    (
      await db.query(
        `SELECT has_table_privilege($1, 'public.transport_vehicle_write_intents', $2) AS held`,
        [role, privilege],
      )
    ).rows[0].held;
  for (const privilege of ['SELECT', 'INSERT']) {
    assert.equal(await held('service_role', privilege), true, `service_role holds ${privilege}`);
  }
  for (const privilege of ['UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) {
    assert.equal(await held('service_role', privilege), false, `service_role must not ${privilege}`);
  }
  for (const role of ['anon', 'authenticated']) {
    for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
      assert.equal(await held(role, privilege), false, `${role} must not ${privilege}`);
    }
  }
});

test('evidence that predates the guards migration is backfilled into the history under its own intent', async () => {
  const old = new PGlite();
  try {
    await old.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role BYPASSRLS;
    `);
    await old.exec(baseSchema);
    await seedLegacyTrip(old);
    await old.exec(migration);
    await old.exec(followUpMigrations[0]);
    await old.query(
      `INSERT INTO public.transport_vehicle_evidence
         (tenant_id, organization_id, vehicle_id, recorded_by, kind, reference, expires_at)
       VALUES ($1, $2, $3, $4, 'permit', 'legacy-ref', '2027-01-01T00:00:00Z')`,
      [ids.tenantA, ids.schoolA1, ids.vehicleA1, ids.officer],
    );
    await old.exec(followUpMigrations[1]);
    const history = await old.query(
      `SELECT h.reference, h.kind, h.recorded_by, h.intent_id = e.intent_id AS same_intent
       FROM public.transport_vehicle_evidence_history h
       JOIN public.transport_vehicle_evidence e
         ON e.tenant_id = h.tenant_id AND e.vehicle_id = h.vehicle_id AND e.kind = h.kind`,
    );
    assert.deepEqual(history.rows, [
      { reference: 'legacy-ref', kind: 'permit', recorded_by: ids.officer, same_intent: true },
    ]);
  } finally {
    await old.close();
  }
});

test('the backend role (service_role) holds the privileges the custody lock and writes need', async () => {
  const student = await seat();
  await db.exec('SET ROLE service_role');
  try {
    // The transition trigger row-locks the learner's assignment (FOR UPDATE),
    // which needs UPDATE on the table; a missing grant would fail every write.
    assert.equal(await code(event(student, 'boarded')), 'OK');
    assert.equal(await code(event(student, 'alighted')), 'OK');
  } finally {
    await db.exec('RESET ROLE');
  }
});

test('no address, coordinate, trail, photo, phone, e-mail or outbound column exists (SC-004)', async () => {
  const forbidden =
    /address|latitude|longitude|(^|_)(lat|lng|lon)($|_)|gps|trail|position|photo|phone|msisdn|e?mail|location_?description|webhook|notify|police/i;
  const columns = await db.query(
    `SELECT table_name, column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name IN (
       'transport_route_versions', 'transport_vehicle_evidence',
       'transport_trip_assignments', 'transport_trip_assignment_intents',
       'transport_handover_authorities',
       'transport_custody_events', 'transport_incidents',
       'transport_incident_escalations')`,
  );
  assert.ok(columns.rows.length > 60, 'the catalogue walk must find the columns');
  assert.deepEqual(
    columns.rows
      .filter((row) => forbidden.test(row.column_name))
      .map((row) => `${row.table_name}.${row.column_name}`),
    [],
  );
});

test('a new intent receipt must carry a consent_ref and it is exactly 100 wide', async () => {
  const student = await seat();
  const seatRow = await db.query(
    `SELECT id FROM public.transport_trip_assignments WHERE student_id = $1`,
    [student],
  );
  const insertIntent = (consent) =>
    db.query(
      `INSERT INTO public.transport_trip_assignment_intents
         (tenant_id, organization_id, assignment_id, intent_id, consent_ref)
       VALUES ($1, $2, $3, gen_random_uuid(), $4)`,
      [ids.tenantA, ids.schoolA1, seatRow.rows[0].id, consent],
    );
  const column = await db.query(
    `SELECT is_nullable, character_maximum_length FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'transport_trip_assignment_intents'
       AND column_name = 'consent_ref'`,
  );
  assert.deepEqual(column.rows, [
    { is_nullable: 'YES', character_maximum_length: 100 },
  ]);
  assert.equal(await code(insertIntent(null)), '23514', 'a new row without consent');
  assert.equal(await code(insertIntent('   ')), '23514', 'blank consent');
  assert.equal(await code(insertIntent('c'.repeat(100))), 'OK');
  assert.equal(await code(insertIntent('c'.repeat(101))), '22001');
});

test('a vehicle with safety evidence cannot be deleted (evidence FK is NO ACTION)', async () => {
  const fk = await db.query(
    `SELECT confdeltype FROM pg_constraint
     WHERE conname = 'transport_vehicle_evidence_vehicle_fkey'`,
  );
  assert.deepEqual(fk.rows, [{ confdeltype: 'a' }]);
  await db.query(
    `INSERT INTO public.transport_vehicle_evidence
       (tenant_id, organization_id, vehicle_id, kind, reference, recorded_by)
     VALUES ($1, $2, $3, 'insurance', 'policy-1', $4)`,
    [ids.tenantA, ids.schoolA2, ids.vehicleA2, ids.officer],
  );
  assert.equal(
    await code(
      db.query(`DELETE FROM public.transport_vehicles WHERE id = $1`, [ids.vehicleA2]),
    ),
    '23503',
  );
  const kept = await db.query(
    `SELECT count(*)::int AS n FROM public.transport_vehicle_evidence WHERE vehicle_id = $1`,
    [ids.vehicleA2],
  );
  assert.equal(kept.rows[0].n, 1);
});

test('vehicle evidence is retained: it moves only under a new intent, is recorded in full and is never deleted', async () => {
  const vehicle = ids.vehicleA1;
  const base = [ids.tenantA, ids.schoolA1, vehicle, ids.officer];
  const intents = [uuid(9, next()), uuid(9, next())];
  const write = (kind, reference, intent) =>
    db.query(
      `INSERT INTO public.transport_vehicle_evidence
         (tenant_id, organization_id, vehicle_id, recorded_by, kind, reference, intent_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [...base, kind, reference, intent],
    );
  const change = (reference, intent) =>
    db.query(
      `UPDATE public.transport_vehicle_evidence
       SET reference = $1, intent_id = $2, updated_at = now()
       WHERE vehicle_id = $3 AND kind = 'inspection'`,
      [reference, intent, vehicle],
    );
  assert.equal(await code(write('inspection', 'cert-1', intents[0])), 'OK');
  assert.equal(await code(change('cert-2', intents[1])), 'OK');
  assert.equal(
    await code(change('cert-1', intents[0])),
    '23505',
    'a late replay of the first intent cannot revert the evidence',
  );
  assert.equal(
    await code(change('cert-3', intents[1])),
    '23514',
    'a change must carry a new intent',
  );
  assert.equal(
    await code(
      db.query(
        `UPDATE public.transport_vehicle_evidence SET kind = 'other'
         WHERE vehicle_id = $1 AND kind = 'inspection'`,
        [vehicle],
      ),
    ),
    '23514',
    'the identity of the evidence cannot change',
  );
  assert.equal(
    await code(
      db.query(
        `DELETE FROM public.transport_vehicle_evidence WHERE vehicle_id = $1 AND kind = 'inspection'`,
        [vehicle],
      ),
    ),
    '23514',
    'retained evidence cannot be deleted',
  );
  const live = await db.query(
    `SELECT reference FROM public.transport_vehicle_evidence
     WHERE vehicle_id = $1 AND kind = 'inspection'`,
    [vehicle],
  );
  assert.deepEqual(live.rows, [{ reference: 'cert-2' }]);
  const history = await db.query(
    `SELECT reference FROM public.transport_vehicle_evidence_history
     WHERE vehicle_id = $1 AND kind = 'inspection' ORDER BY recorded_at, reference`,
    [vehicle],
  );
  assert.deepEqual(history.rows, [{ reference: 'cert-1' }, { reference: 'cert-2' }]);
  for (const statement of ['UPDATE', 'DELETE']) {
    const sql =
      statement === 'UPDATE'
        ? `UPDATE public.transport_vehicle_evidence_history SET reference = 'x' WHERE vehicle_id = $1`
        : `DELETE FROM public.transport_vehicle_evidence_history WHERE vehicle_id = $1`;
    assert.equal(await code(db.query(sql, [vehicle])), '23514', `history ${statement}`);
  }
});

test('evidence constraints: blank reference, bad kind, foreign school and evidence retained despite the retired purge setting', async () => {
  const insert = (organization, kind, reference) =>
    db.query(
      `INSERT INTO public.transport_vehicle_evidence
         (tenant_id, organization_id, vehicle_id, recorded_by, kind, reference)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [ids.tenantA, organization, ids.vehicleA1, ids.officer, kind, reference],
    );
  assert.equal(await code(insert(ids.schoolA1, 'permit', '   ')), '23514');
  assert.equal(await code(insert(ids.schoolA1, 'Bad Kind', 'ref')), '23514');
  assert.equal(await code(insert(ids.schoolA2, 'permit', 'ref')), '23503', 'another school');
  assert.equal(await code(insert(ids.schoolA1, 'permit', 'ref')), 'OK');
  assert.equal(await code(insert(ids.schoolA1, 'permit', 'ref-2')), '23505', 'one row per vehicle and kind');
  await db.exec(`BEGIN; SET LOCAL brightpath.transport_retention_purge = 'on';`);
  assert.equal(
    await code(db.query(`DELETE FROM public.transport_vehicle_evidence WHERE kind = 'permit'`)),
    '23514',
    'evidence is retained even with the old purge setting',
  );
  await db.exec('ROLLBACK');
});

test('a handover authority is unique per grant and can only be revoked', async () => {
  const student = await seat();
  const grant = (recipient = 'guardian-1', from = '2026-10-01T00:00:00Z') =>
    db.query(
      `INSERT INTO public.transport_handover_authorities
         (tenant_id, organization_id, student_id, recipient_ref, valid_from, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [ids.tenantA, ids.schoolA1, student, recipient, from, ids.officer],
    );
  assert.equal(await code(grant()), 'OK');
  assert.equal(await code(grant()), '23505', 'the same grant twice');
  assert.equal(await code(grant('guardian-2')), 'OK');
  const edit = (set) =>
    db.query(
      `UPDATE public.transport_handover_authorities SET ${set}
       WHERE student_id = $1 AND recipient_ref = 'guardian-1'`,
      [student],
    );
  assert.equal(await code(edit(`recipient_ref = 'someone-else'`)), '23514', 'edit');
  assert.equal(await code(edit(`valid_to = '2099-01-01T00:00:00Z'`)), '23514', 'extend');
  assert.equal(await code(edit(`revoked_at = now()`)), 'OK', 'revoke');
  assert.equal(await code(edit(`revoked_at = NULL`)), '23514', 'un-revoke');
  assert.equal(
    await code(
      db.query(`DELETE FROM public.transport_handover_authorities WHERE student_id = $1`, [student]),
    ),
    '23514',
    'delete',
  );
});

test('a seat is open exactly while it has no end time, and its identity is fixed', async () => {
  const student = await seat();
  const update = (set) =>
    db.query(
      `UPDATE public.transport_trip_assignments SET ${set} WHERE student_id = $1`,
      [student],
    );
  assert.equal(await code(update(`status = 'ended'`)), '23514', 'ended without an end time');
  assert.equal(await code(update(`ended_at = now()`)), '23514', 'an end time on an open seat');
  assert.equal(await code(update(`trip_id = '${ids.tripB}'`)), '23514', 'moved to another trip');
  assert.equal(await code(update(`intent_id = gen_random_uuid()`)), '23514', 'new intent');
  assert.equal(await code(update(`status = 'ended', ended_at = now()`)), 'OK');
  assert.equal(await code(update(`status = 'assigned', ended_at = NULL`)), 'OK', 're-seat');
});

test('a vehicle with trips cannot change school; assignment intents keep a school and a real consent', async () => {
  assert.equal(
    await code(
      db.query(`UPDATE public.transport_vehicles SET organization_id = $1 WHERE id = $2`, [
        ids.schoolA2,
        ids.vehicleA1,
      ]),
    ),
    '23514',
  );
  const student = await seat();
  const seatRow = await db.query(
    `SELECT id FROM public.transport_trip_assignments WHERE student_id = $1`,
    [student],
  );
  const intent = (organization, consent) =>
    db.query(
      `INSERT INTO public.transport_trip_assignment_intents
         (tenant_id, organization_id, assignment_id, intent_id, consent_ref)
       VALUES ($1, $2, $3, gen_random_uuid(), $4)`,
      [ids.tenantA, organization, seatRow.rows[0].id, consent],
    );
  assert.equal(await code(intent(ids.schoolA1, '   ')), '23514', 'blank consent');
  assert.equal(await code(intent(ids.schoolA2, 'c')), '23503', 'a different school');
  assert.equal(await code(intent(ids.schoolA1, 'c')), 'OK');
});

test('transport migrations sort after dev newest and keep their relative order', async () => {
  const dir = resolve(process.env.MIGRATIONS_DIR ?? join(here, '..'));
  const files = (await readdir(dir)).filter((f) => /^\d{14}_.+\.sql$/.test(f)).sort();
  const transport = [
    '20261020000100_bpa_transport.sql',
    '20261020000200_transport_assignment_intent_consent.sql',
    '20261023000100_transport_evidence_history_and_guards.sql',
  ];
  const devNewest = '20261018020000_assessment_soft_delete.sql';
  assert.ok(files.includes(devNewest), devNewest);
  const indexes = transport.map((f) => files.indexOf(f));
  assert.ok(indexes.every((i) => i > files.indexOf(devNewest)));
  assert.deepEqual([...indexes].sort((a, b) => a - b), indexes);
});

test('the guards follow-up migration runs in one explicit transaction', () => {
  const lines = followUpMigrations[1].split('\n').filter((l) => l && !l.startsWith('--'));
  assert.equal(lines[0], 'BEGIN;');
  assert.equal(lines.at(-1), 'COMMIT;');
});
