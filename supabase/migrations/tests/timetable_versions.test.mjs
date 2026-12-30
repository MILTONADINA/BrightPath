// Run: node --test supabase/migrations/tests/timetable_versions.test.mjs
// Applies the real feature-89 timetable migrations to in-process Postgres (PGlite with
// btree_gist) and proves the database-level guarantees behind FR-005, FR-006, FR-008,
// FR-009, FR-011, FR-012, FR-016 and FR-017: the exclusion constraint refuses an
// overlapping claim, publication is atomic and replayable, validation reports every
// collision kind, published versions and withdrawal facts are immutable.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');

const uuid = (kind, n) =>
  `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ids = {
  tenant: uuid(1, 1),
  orgA: uuid(2, 1),
  orgB: uuid(2, 2),
  term: uuid(3, 1),
  termOverlap: uuid(3, 2),
  termDst: uuid(3, 3),
  classA: uuid(4, 1),
  classA2: uuid(4, 2),
  classB: uuid(4, 3),
  sectionA: uuid(5, 1),
  sectionA2: uuid(5, 2),
  sectionB: uuid(5, 3),
  staffA: uuid(6, 1),
  staffA2: uuid(6, 2),
  staffB: uuid(6, 3),
  userA: uuid(7, 1),
  userA2: uuid(7, 2),
  userB: uuid(7, 3),
  subject: uuid(8, 1),
  roomA: uuid(9, 1),
  roomA2: uuid(9, 2),
  roomB: uuid(9, 3),
  actor: uuid(10, 1),
  actor2: uuid(10, 2),
};

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.terms (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    start_date date NOT NULL, end_date date NOT NULL);
  CREATE TABLE public.classes (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id));
  CREATE TABLE public.programs (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id));
  CREATE TABLE public.class_sections (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    class_id uuid REFERENCES public.classes(id), program_id uuid REFERENCES public.programs(id));
  CREATE TABLE public.staff (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id),
    organization_id uuid NOT NULL REFERENCES public.organizations(id), user_id uuid NOT NULL);
  CREATE TABLE public.departments (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid);
  CREATE TABLE public.subjects (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL, department_id uuid REFERENCES public.departments(id));
  CREATE TABLE public.class_subjects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL,
    class_section_id uuid NOT NULL, subject_id uuid NOT NULL, teacher_id uuid,
    effective_to date);
  CREATE TABLE public.facilities (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id), name text NOT NULL DEFAULT 'room');
  CREATE TABLE public.audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL,
    user_id uuid, action varchar(255) NOT NULL, resource_type varchar(100) NOT NULL,
    resource_id uuid, school_id uuid, changes jsonb, status varchar(50) NOT NULL);

  INSERT INTO public.tenants (id) VALUES ('${ids.tenant}');
  INSERT INTO public.organizations (id, tenant_id) VALUES
    ('${ids.orgA}', '${ids.tenant}'), ('${ids.orgB}', '${ids.tenant}');
  INSERT INTO public.terms (id, tenant_id, start_date, end_date) VALUES
    ('${ids.term}', '${ids.tenant}', '2026-09-01', '2026-12-15'),
    ('${ids.termDst}', '${ids.tenant}', '2027-03-01', '2027-04-30');
  INSERT INTO public.classes (id, tenant_id, organization_id) VALUES
    ('${ids.classA}', '${ids.tenant}', '${ids.orgA}'),
    ('${ids.classA2}', '${ids.tenant}', '${ids.orgA}'),
    ('${ids.classB}', '${ids.tenant}', '${ids.orgB}');
  INSERT INTO public.class_sections (id, tenant_id, class_id) VALUES
    ('${ids.sectionA}', '${ids.tenant}', '${ids.classA}'),
    ('${ids.sectionA2}', '${ids.tenant}', '${ids.classA2}'),
    ('${ids.sectionB}', '${ids.tenant}', '${ids.classB}');
  INSERT INTO public.staff (id, tenant_id, organization_id, user_id) VALUES
    ('${ids.staffA}', '${ids.tenant}', '${ids.orgA}', '${ids.userA}'),
    ('${ids.staffA2}', '${ids.tenant}', '${ids.orgA}', '${ids.userA2}'),
    ('${ids.staffB}', '${ids.tenant}', '${ids.orgB}', '${ids.userB}');
  INSERT INTO public.subjects (id, tenant_id) VALUES ('${ids.subject}', '${ids.tenant}');
  INSERT INTO public.class_subjects (tenant_id, class_section_id, subject_id, teacher_id) VALUES
    ('${ids.tenant}', '${ids.sectionA}', '${ids.subject}', '${ids.userA}'),
    ('${ids.tenant}', '${ids.sectionA2}', '${ids.subject}', '${ids.userA2}');
  INSERT INTO public.facilities (id, tenant_id) VALUES
    ('${ids.roomA}', '${ids.tenant}'), ('${ids.roomA2}', '${ids.tenant}'), ('${ids.roomB}', '${ids.tenant}');
`;

async function timetableMigrations() {
  const names = (await readdir(migrationsDir))
    .filter((name) => /^\d{14}_(timetable_versions_.*|retire_derived_terms)\.sql$/.test(name))
    .sort();
  assert.ok(names.length === 3, 'the timetable migrations and the term retirement exist');
  return Promise.all(names.map((name) => readFile(join(migrationsDir, name), 'utf8')));
}

async function freshDb() {
  const db = new PGlite({ extensions: { btree_gist } });
  await db.exec(baseSchema);
  for (const sql of await timetableMigrations()) await db.exec(sql);
  await db.query(
    `UPDATE public.facilities SET organization_id = $1 WHERE id IN ($2, $3)`,
    [ids.orgA, ids.roomA, ids.roomA2],
  );
  await db.query(`UPDATE public.facilities SET organization_id = $1 WHERE id = $2`, [
    ids.orgB,
    ids.roomB,
  ]);
  return db;
}

async function expectReject(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

async function addPolicy(db, overrides = {}) {
  const v = {
    no: 1,
    rule: 'exception_allowed',
    before: 10,
    after: 0,
    notice: 60,
    ...overrides,
  };
  const { rows } = await db.query(
    `INSERT INTO public.timetable_policy_versions (
       tenant_id, organization_id, version_no, allocation_model, collision_rule,
       margin_before_min, margin_after_min, notice_minutes, custody_minutes,
       accommodation_version, max_slots_per_version, max_slots_per_request, intent_id, created_by)
     VALUES ($1, $2, $3, 'fixed_cohort', $4, $5, $6, $7, 1440, 1, 2000, 500, gen_random_uuid(), $8)
     RETURNING id`,
    [ids.tenant, ids.orgA, v.no, v.rule, v.before, v.after, v.notice, ids.actor],
  );
  return rows[0].id;
}

// A draft with the given slot rows. Slots: [{no, section, room, staff, start, end, day, from, to}]
async function addDraft(db, policyId, slots, options = {}) {
  const o = { period: ids.term, tz: 'Africa/Nairobi', state: 'draft', ...options };
  const { rows } = await db.query(
    `INSERT INTO public.timetable_versions (
       tenant_id, organization_id, period_id, state, name, school_timezone,
       policy_version_id, created_by, base_version)
     VALUES ($1, $2, $3, 'draft', 'Term timetable', $4, $5, $6, $7) RETURNING id`,
    [ids.tenant, ids.orgA, o.period, o.tz, policyId, ids.actor, o.base ?? 0],
  );
  const draftId = rows[0].id;
  for (const s of slots) {
    await db.query(
      `INSERT INTO public.timetable_version_slots (
         tenant_id, organization_id, version_id, slot_no, class_section_id, subject_id,
         local_day, local_start, local_end, local_date_from, local_date_to,
         room_id, staff_ids, cohort_ids)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [
        ids.tenant,
        ids.orgA,
        draftId,
        s.no,
        s.section ?? ids.sectionA,
        ids.subject,
        s.day ?? 1,
        s.start ?? '08:00',
        s.end ?? '08:40',
        s.from ?? '2026-09-07',
        s.to ?? '2026-09-28',
        s.room === undefined ? ids.roomA : s.room,
        s.staff ?? [ids.staffA],
        s.cohorts ?? [s.section ?? ids.sectionA],
      ],
    );
  }
  if (o.state === 'validated') {
    await db.query(
      `UPDATE public.timetable_versions SET state = 'validated', validated_at = now(),
         validated_by = $2, slot_count = $3 WHERE id = $1`,
      [draftId, ids.actor, slots.length],
    );
  } else {
    await db.query(`UPDATE public.timetable_versions SET slot_count = $2 WHERE id = $1`, [
      draftId,
      slots.length,
    ]);
  }
  return draftId;
}

const validate = async (db, draftId, tz = 'Africa/Nairobi') => {
  const { rows } = await db.query(
    `SELECT public.timetable_version_validate($1, $2, $3, $4) AS report`,
    [ids.tenant, ids.orgA, draftId, tz],
  );
  return rows[0].report;
};

const publish = (db, draftId, intent, revision = 1, actor = ids.actor, tz = 'Africa/Nairobi') =>
  db.query(`SELECT public.timetable_version_publish($1, $2, $3, $4, $5, $6, $7) AS id`, [
    ids.tenant,
    ids.orgA,
    draftId,
    actor,
    intent,
    revision,
    tz,
  ]);

const types = (report) => report.map((e) => e.type).sort();

test('FR-008 validation reports every collision kind without touching published state', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db);
  const draft = await addDraft(db, policy, [
    { no: 1, staff: [ids.staffA], room: ids.roomA, section: ids.sectionA },
    // same teacher, same time -> teacher; same room -> room; another cohort
    { no: 2, staff: [ids.staffA], room: ids.roomA, section: ids.sectionA2 },
    // cross-school room and staff, impossible time, wrong period
    { no: 3, staff: [ids.staffB], room: ids.roomB, start: '09:00', end: '08:00', from: '2026-08-01', to: '2026-08-30', section: ids.sectionA2, day: 2 },
  ]);
  const report = await validate(db, draft);
  const got = types(report);
  for (const expected of ['teacher_collision', 'room_collision', 'cross_school', 'impossible_local_time', 'wrong_period']) {
    assert.ok(got.includes(expected), `${expected} reported: ${got.join(',')}`);
  }
  const foreign = report.filter((e) => e.type === 'cross_school');
  assert.ok(foreign.every((e) => e.resource_id === undefined && e.id === undefined), 'foreign rows are never named');
  const { rows } = await db.query(`SELECT count(*)::int AS n FROM public.timetable_reservations`);
  assert.equal(rows[0].n, 0);
  await db.close();
});

// BM-230: a term a later calendar version dropped overlaps nothing.
test('FR-008 a retired term is not reported as overlapping', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db);
  await db.query(
    `INSERT INTO public.terms (id, tenant_id, start_date, end_date, retired_at) VALUES ($1, $2, '2026-12-01', '2027-01-20', now())`,
    [ids.termOverlap, ids.tenant],
  );
  const draft = await addDraft(db, policy, [{ no: 1 }]);
  assert.ok(!types(await validate(db, draft)).includes('overlapping_terms'));
  await db.close();
});

test('FR-008 an unknown timezone, a stale base and an overlapping term are each reported', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db);
  await db.query(
    `INSERT INTO public.terms (id, tenant_id, start_date, end_date) VALUES ($1, $2, '2026-12-01', '2027-01-20')`,
    [ids.termOverlap, ids.tenant],
  );
  const draft = await addDraft(db, policy, [{ no: 1 }], { base: 3 });
  const stale = await validate(db, draft);
  assert.ok(types(stale).includes('stale_base'));
  assert.ok(types(stale).includes('overlapping_terms'));
  await db.query(`UPDATE public.timetable_versions SET school_timezone = 'Nowhere/Land' WHERE id = $1`, [draft]);
  assert.deepEqual(types(await validate(db, draft, 'Nowhere/Land')), ['timezone']);
  await db.close();
});

test('FR-012 a daylight-saving gap time is an impossible local time on that date only', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db, { before: 0 });
  // Europe/London springs forward on 2027-03-28: 01:30 does not exist that Sunday.
  const gap = await addDraft(
    db,
    policy,
    [{ no: 1, day: 7, start: '01:30', end: '02:30', from: '2027-03-21', to: '2027-04-04' }],
    { period: ids.termDst, tz: 'Europe/London' },
  );
  assert.deepEqual(types(await validate(db, gap, 'Europe/London')), ['impossible_local_time']);
  const ok = await addDraft(
    db,
    policy,
    [{ no: 1, day: 7, start: '01:30', end: '02:30', from: '2027-04-04', to: '2027-04-11' }],
    { period: ids.termDst, tz: 'Europe/London' },
  );
  assert.deepEqual(await validate(db, ok, 'Europe/London'), []);
  await db.close();
});

test('SC-004 the same local slot maps to different UTC instants before and after a clock change', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db, { before: 0 });
  const draft = await addDraft(
    db,
    policy,
    [{ no: 1, day: 1, start: '10:00', end: '11:00', from: '2027-03-22', to: '2027-03-29', staff: [], room: null }],
    { period: ids.termDst, tz: 'Europe/London' },
  );
  const { rows } = await db.query(
    `SELECT lower(during) AS lo FROM public.timetable_version_intervals($1, $2, $3)
      WHERE resource_kind = 'cohort' ORDER BY local_date`,
    [ids.tenant, ids.orgA, draft],
  );
  const hours = rows.map((r) => new Date(r.lo).getUTCHours());
  assert.deepEqual(hours, [10, 9]); // GMT before 2027-03-28, BST after
  await db.close();
});

test('FR-011 publish promotes exactly one validated draft with provenance and replays on the same intent', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db);
  const draft = await addDraft(db, policy, [{ no: 1 }], { state: 'validated' });
  const intent = uuid(11, 1);
  const first = (await publish(db, draft, intent)).rows[0].id;
  const replay = (await publish(db, draft, intent)).rows[0].id;
  assert.equal(first, replay);
  const { rows } = await db.query(
    `SELECT state, version_no, source_draft_id, published_by, supersedes FROM public.timetable_versions WHERE id = $1`,
    [first],
  );
  assert.deepEqual(rows[0], {
    state: 'published',
    version_no: 1,
    source_draft_id: draft,
    published_by: ids.actor,
    supersedes: null,
  });
  const count = await db.query(
    `SELECT count(*)::int AS n FROM public.timetable_versions WHERE state = 'published'`,
  );
  assert.equal(count.rows[0].n, 1);
  const ptr = await db.query(`SELECT version_id, pointer_version FROM public.timetable_publication_pointer`);
  assert.deepEqual(ptr.rows, [{ version_id: first, pointer_version: 1 }]);
  const audit = await db.query(`SELECT action FROM public.audit_logs`);
  assert.deepEqual(audit.rows, [{ action: 'timetable.published' }]);
  await expectReject(publish(db, draft, uuid(11, 2), 1), /timetable\.(stale_base|validation_required)/);
  await db.close();
});

test('FR-011 a publish intent reused for a different draft is an intent conflict', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db);
  const one = await addDraft(db, policy, [{ no: 1 }], { state: 'validated' });
  const two = await addDraft(db, policy, [{ no: 1, room: ids.roomA2, staff: [ids.staffA2], section: ids.sectionA2 }], { state: 'validated' });
  await publish(db, one, uuid(11, 3));
  await expectReject(publish(db, two, uuid(11, 3)), /timetable\.intent_conflict/);
  await db.close();
});

test('FR-005 the exclusion constraint refuses an overlapping claim and a later publisher is told the resource kind, leaving no partial reservation', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db);
  const first = await addDraft(db, policy, [{ no: 1, from: '2026-12-07', to: '2026-12-14' }], { state: 'validated' });
  await publish(db, first, uuid(12, 1));
  await db.query(
    `INSERT INTO public.terms (id, tenant_id, start_date, end_date) VALUES ($1, $2, '2026-12-01', '2027-01-20')`,
    [ids.termOverlap, ids.tenant],
  );
  const before = (await db.query(`SELECT count(*)::int AS n FROM public.timetable_reservations`)).rows[0].n;
  assert.ok(before > 0);
  // The database constraint is the backstop even when validation is bypassed.
  await expectReject(
    db.query(
      `INSERT INTO public.timetable_reservations (tenant_id, organization_id, version_id, slot_no, resource_kind, resource_id, during)
       SELECT tenant_id, organization_id, version_id, slot_no, resource_kind, resource_id, during
         FROM public.timetable_reservations LIMIT 1`,
    ),
    /timetable_reservations_no_overlap/,
  );
  // Another period wanting the same room, teacher and cohort at overlapping local times.
  const clash = await addDraft(db, policy, [{ no: 1, from: '2026-12-07', to: '2026-12-14' }], { state: 'validated', period: ids.termOverlap });
  const report = await validate(db, clash);
  const kinds = report.filter((e) => e.type === 'published_collision').map((e) => e.resource_kind).sort();
  assert.deepEqual(kinds, ['cohort', 'room', 'staff']);
  await expectReject(publish(db, clash, uuid(12, 2)), /timetable\.validation_failed/);
  const after = (await db.query(`SELECT count(*)::int AS n FROM public.timetable_reservations`)).rows[0].n;
  assert.equal(after, before, 'no partial reservation');
  await db.close();
});

test('FR-006 a second publication supersedes the first, retains it and releases its claims', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db);
  const draft = await addDraft(db, policy, [{ no: 1 }], { state: 'validated' });
  const first = (await publish(db, draft, uuid(14, 1))).rows[0].id;
  // venue corrected: edit the draft (rebase on the new pointer), validate, publish again
  await db.query(
    `UPDATE public.timetable_versions SET revision = 2, base_version = 1, state = 'draft' WHERE id = $1`,
    [draft],
  );
  await db.query(`UPDATE public.timetable_version_slots SET room_id = $2 WHERE version_id = $1`, [draft, ids.roomA2]);
  assert.deepEqual(await validate(db, draft), []);
  await db.query(`UPDATE public.timetable_versions SET state = 'validated', validated_at = now(), validated_by = $2 WHERE id = $1`, [draft, ids.actor]);
  const second = (await publish(db, draft, uuid(14, 2), 2)).rows[0].id;
  assert.notEqual(first, second);
  const states = await db.query(`SELECT id, state, version_no, supersedes FROM public.timetable_versions WHERE version_no IS NOT NULL ORDER BY version_no`);
  assert.deepEqual(states.rows.map((r) => [r.state, r.version_no, r.supersedes]), [
    ['superseded', 1, null],
    ['published', 2, first],
  ]);
  const released = await db.query(`SELECT count(*)::int AS n FROM public.timetable_reservations WHERE version_id = $1 AND released_at IS NULL`, [first]);
  assert.equal(released.rows[0].n, 0);
  const fact = await db.query(`SELECT kind, successor_version_id FROM public.timetable_withdrawals`);
  assert.deepEqual(fact.rows, [{ kind: 'supersede', successor_version_id: second }]);
  const deliveries = await db.query(`SELECT version_id, state FROM public.timetable_deliveries ORDER BY created_at`);
  assert.ok(deliveries.rows.every((r) => r.state === 'queued'));
  assert.ok(deliveries.rows.some((r) => r.version_id === second));
  await db.close();
});

test('FR-009 editing a draft never alters the published version or its slots', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db);
  const draft = await addDraft(db, policy, [{ no: 1 }], { state: 'validated' });
  const published = (await publish(db, draft, uuid(15, 1))).rows[0].id;
  await db.query(`UPDATE public.timetable_versions SET state = 'draft' WHERE id = $1`, [draft]);
  await db.query(`UPDATE public.timetable_version_slots SET local_start = '09:00', local_end = '09:40' WHERE version_id = $1`, [draft]);
  const slot = await db.query(`SELECT to_char(local_start, 'HH24:MI') AS s FROM public.timetable_version_slots WHERE version_id = $1`, [published]);
  assert.deepEqual(slot.rows, [{ s: '08:00' }]);
  await expectReject(
    db.query(`UPDATE public.timetable_version_slots SET local_start = '10:00' WHERE version_id = $1`, [published]),
    /timetable\.slots_immutable/,
  );
  await expectReject(db.query(`UPDATE public.timetable_versions SET name = 'x' WHERE id = $1`, [published]), /timetable\.version_immutable/);
  await expectReject(db.query(`DELETE FROM public.timetable_versions WHERE id = $1`, [published]), /timetable\.version_immutable/);
  await db.close();
});

test('FR-016 withdrawal keeps the draft, records an immutable fact, releases claims and clears the pointer at the effective time', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db, { notice: 0 });
  const draft = await addDraft(db, policy, [{ no: 1 }], { state: 'validated' });
  const published = (await publish(db, draft, uuid(16, 1))).rows[0].id;
  const withdraw = (intent, effective, base = 1) =>
    db.query(`SELECT public.timetable_version_withdraw($1, $2, $3, $4, $5, $6, $7, $8, $9) AS id`, [
      ids.tenant, ids.orgA, published, ids.actor2, intent, effective, 'Term cancelled', 'Wrong venue list', base,
    ]);
  // Effective exactly now() is due immediately. A client-side timestamp is always a
  // few milliseconds behind the database clock, which reads as a too-short notice even
  // under a zero-notice policy (the fixture race, not a policy decision).
  const withdrawNow = (intent, base = 1) =>
    db.query(`SELECT public.timetable_version_withdraw($1, $2, $3, $4, $5, now(), $6, $7, $8) AS id`, [
      ids.tenant, ids.orgA, published, ids.actor2, intent, 'Term cancelled', 'Wrong venue list', base,
    ]);
  await expectReject(withdraw(uuid(16, 2), new Date(Date.now() + 3600_000).toISOString(), 0), /timetable\.stale_base/);
  const fact = (await withdrawNow(uuid(16, 3))).rows[0].id;
  assert.equal((await withdrawNow(uuid(16, 3))).rows[0].id, fact, 'same intent replays');
  const draftRow = await db.query(`SELECT state FROM public.timetable_versions WHERE id = $1`, [draft]);
  assert.deepEqual(draftRow.rows, [{ state: 'validated' }]);
  const v = await db.query(`SELECT state FROM public.timetable_versions WHERE id = $1`, [published]);
  assert.deepEqual(v.rows, [{ state: 'withdrawn' }]);
  const ptr = await db.query(`SELECT version_id FROM public.timetable_publication_pointer`);
  assert.deepEqual(ptr.rows, [{ version_id: null }]);
  const open = await db.query(`SELECT count(*)::int AS n FROM public.timetable_reservations WHERE released_at IS NULL`);
  assert.equal(open.rows[0].n, 0);
  await expectReject(db.query(`UPDATE public.timetable_withdrawals SET reason = 'changed'`), /timetable\.append_only/);
  await expectReject(db.query(`DELETE FROM public.timetable_withdrawals`), /timetable\.append_only/);
  await expectReject(db.query(`TRUNCATE public.timetable_withdrawals`), /timetable\.append_only|cannot truncate/);
  await expectReject(withdraw(uuid(16, 4), new Date().toISOString(), 2), /timetable\.not_published/);
  await db.close();
});

test('FR-016 a withdrawal needs the policy notice and stays pending until its effective time', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db, { notice: 120 });
  const draft = await addDraft(db, policy, [{ no: 1 }], { state: 'validated' });
  const published = (await publish(db, draft, uuid(17, 1))).rows[0].id;
  const withdraw = (intent, effective) =>
    db.query(`SELECT public.timetable_version_withdraw($1, $2, $3, $4, $5, $6, $7, $8, $9) AS id`, [
      ids.tenant, ids.orgA, published, ids.actor2, intent, effective, null, 'Cancelled', 1,
    ]);
  await expectReject(withdraw(uuid(17, 2), new Date(Date.now() + 60_000).toISOString()), /timetable\.notice_too_short/);
  await withdraw(uuid(17, 3), new Date(Date.now() + 3 * 3600_000).toISOString());
  const v = await db.query(`SELECT state FROM public.timetable_versions WHERE id = $1`, [published]);
  assert.deepEqual(v.rows, [{ state: 'published' }], 'still current before the effective time');
  await expectReject(withdraw(uuid(17, 4), new Date(Date.now() + 4 * 3600_000).toISOString()), /timetable\.already_withdrawn/);
  await db.close();
});

test('FR-004 an exception bound to a superseded policy version refuses publication as stale', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db);
  const draft = await addDraft(
    db,
    policy,
    [
      { no: 1, start: '08:00', end: '09:00', staff: [ids.staffA], room: ids.roomA, section: ids.sectionA, cohorts: [ids.sectionA] },
      { no: 2, start: '08:30', end: '09:30', staff: [ids.staffA2], room: ids.roomA2, section: ids.sectionA2, cohorts: [ids.sectionA2, ids.sectionA] },
    ],
  );
  const before = await validate(db, draft);
  assert.deepEqual(types(before), ['class_collision']);
  await db.query(
    `INSERT INTO public.timetable_clash_exceptions (
       tenant_id, organization_id, version_id, slot_no_a, slot_no_b, resource_kind, resource_id,
       reviewer_id, reason, offering_versions, policy_version_id, accommodation_version, expires_at, intent_id)
     VALUES ($1, $2, $3, 1, 2, 'cohort', $4, $5, 'Approved accommodation', '[]'::jsonb, $6, 1, now() + interval '30 days', gen_random_uuid())`,
    [ids.tenant, ids.orgA, draft, ids.sectionA, ids.actor2, policy],
  );
  assert.deepEqual(await validate(db, draft), [], 'a current exception covers the overlap');
  await db.query(`UPDATE public.timetable_versions SET state = 'validated', validated_at = now(), validated_by = $2 WHERE id = $1`, [draft, ids.actor]);
  await addPolicy(db, { no: 2 }); // the accommodation policy changed after the exception
  await expectReject(publish(db, draft, uuid(18, 1)), /timetable\.policy_stale/);
  const published = await db.query(`SELECT count(*)::int AS n FROM public.timetable_versions WHERE state = 'published'`);
  assert.equal(published.rows[0].n, 0, 'the current schedule is preserved');
  await db.close();
});

test('FR-017 publish refuses a draft that was not validated and never accepts a non-draft source', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db);
  const raw = await addDraft(db, policy, [{ no: 1 }]);
  await expectReject(publish(db, raw, uuid(19, 1)), /timetable\.validation_required/);
  const bad = await addDraft(db, policy, [{ no: 1, start: '09:00', end: '08:00' }], { state: 'validated' });
  await expectReject(publish(db, bad, uuid(19, 2)), /timetable\.validation_failed/);
  const draft = await addDraft(db, policy, [{ no: 1, room: ids.roomA2, staff: [ids.staffA2], section: ids.sectionA2 }], { state: 'validated' });
  const published = (await publish(db, draft, uuid(19, 3))).rows[0].id;
  await expectReject(publish(db, published, uuid(19, 4)), /timetable\.not_a_draft/);
  await db.close();
});

test('FR-017 a removed teacher assignment blocks publication with its reason', async () => {
  const db = await freshDb();
  const policy = await addPolicy(db);
  const draft = await addDraft(db, policy, [{ no: 1 }], { state: 'validated' });
  await db.query(`DELETE FROM public.class_subjects WHERE class_section_id = $1`, [ids.sectionA]);
  const report = await validate(db, draft);
  assert.deepEqual(report.filter((e) => e.type === 'removed_assignment').map((e) => e.reason), ['teacher_not_assigned']);
  await expectReject(publish(db, draft, uuid(19, 5)), /timetable\.validation_failed/);
  await db.close();
});

test('every timetable table has RLS on and denies direct client roles', async () => {
  const db = await freshDb();
  const { rows } = await db.query(
    `SELECT c.relname, c.relrowsecurity,
            (SELECT count(*)::int FROM pg_policy p WHERE p.polrelid = c.oid) AS policies
       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname LIKE 'timetable\\_%' ESCAPE '\\' AND c.relkind = 'r'`,
  );
  assert.equal(rows.length, 8);
  for (const row of rows) {
    assert.equal(row.relrowsecurity, true, row.relname);
    assert.ok(row.policies >= 1, row.relname);
  }
  await db.close();
});
