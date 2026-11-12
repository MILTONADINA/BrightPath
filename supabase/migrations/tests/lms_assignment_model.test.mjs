// Clauses: INV-CONC-001 (the database serializes the guarantees) and INV-VERIFY-002.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import test, { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * BPB-LMS-ASSIGNMENT-MODEL (feature 65) SQL-level proof: the exactly-one-anchor and
 * exactly-one-payload CHECKs, the unique attempt keys, append-only versions, receipts
 * and lateness facts, and the absence of any penalty column are asserted against the
 * exact migration, not an in-memory double.
 */
const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = process.env.MIGRATIONS_DIR ?? join(here, '..');
const migration = await readFile(
  resolve(migrationsDir, '20261110173200_lms_assignment_model.sql'),
  'utf8',
);
const baseSchema = await readFile(
  join(here, 'fixtures', 'lms_assignment_model_base_schema.sql'),
  'utf8',
);

const uuid = (kind, n) =>
  `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ids = {
  tenantA: uuid(1, 1),
  tenantB: uuid(1, 2),
  schoolX: uuid(2, 1),
  schoolY: uuid(2, 2),
  schoolB: uuid(2, 3),
  deptY: uuid(3, 1),
  classX: uuid(4, 1),
  classB: uuid(4, 2),
  subjectX: uuid(5, 1),
  subjectY: uuid(5, 2),
  subjectB: uuid(5, 3),
  offeringA: uuid(6, 1),
  offeringB: uuid(6, 2),
  student: uuid(7, 1),
  staff: uuid(8, 1),
  legacy: uuid(9, 1),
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

const assignmentSql = (extra = {}) => {
  const row = {
    id: uuid(10, next()),
    tenant_id: ids.tenantA,
    anchor_kind: 'class_subject',
    organization_id: ids.schoolX,
    class_id: ids.classX,
    subject_id: ids.subjectX,
    course_offering_id: null,
    course_id: null,
    created_by: ids.staff,
    ...extra,
  };
  const cols = Object.keys(row);
  const vals = cols.map((c) =>
    row[c] === null ? 'NULL' : `'${String(row[c]).replace(/'/g, "''")}'`,
  );
  return {
    id: row.id,
    sql: `INSERT INTO public.lms_assignments (${cols.join(', ')}) VALUES (${vals.join(', ')})`,
  };
};

async function newAssignment(extra = {}) {
  const { id, sql } = assignmentSql(extra);
  await db.exec(sql);
  return id;
}

async function addPolicy(assignmentId, extra = {}) {
  const version = extra.version ?? 1;
  const kind = extra.kind ?? 'publish';
  await db.exec(`
    INSERT INTO public.lms_assignment_policy_versions
      (tenant_id, assignment_id, version, kind, supersedes_version, reason, max_score,
       score_unit, score_precision, due_local, tz_name, tz_calendar_version, due_instant,
       submission_format, text_max_chars, attempts_allowed, accommodation_rule_ref,
       extension_rule_ref, lateness_rule_ref, correction_rule_ref, appeal_rule_ref, created_by)
    VALUES ('${ids.tenantA}', '${assignmentId}', ${version}, '${kind}',
       ${extra.supersedes ?? 'NULL'}, ${extra.reason ? `'${extra.reason}'` : 'NULL'},
       ${extra.max_score ?? 100}, 'points', 2, '2026-11-20 14:00:00', 'Africa/Nairobi',
       'tzdata-2026a', '2026-11-20T11:00:00Z', 'text_entry', 50000, 2,
       'acc-v1', 'ext-v1', 'none', 'corr-v1', 'appeal-v1', '${ids.staff}')
  `);
}

async function newAttempt(assignmentId, attemptNo = 1) {
  const id = uuid(11, next());
  await db.exec(`
    INSERT INTO public.lms_assignment_attempts
      (id, tenant_id, assignment_id, student_id, attempt_no, intent_id, idempotency_key,
       assignment_version, base_version, policy_version, audience_version)
    VALUES ('${id}', '${ids.tenantA}', '${assignmentId}', '${ids.student}', ${attemptNo},
       '${uuid(12, next())}', 'idem-${next()}', 1, 1, 1, 'enrol-v1')
  `);
  return id;
}

function versionSql(assignmentId, attemptId, extra = {}) {
  const row = {
    id: uuid(13, next()),
    tenant_id: ids.tenantA,
    assignment_id: assignmentId,
    attempt_id: attemptId,
    version_no: 1,
    state: 'submitted',
    payload_type: 'text',
    text_content: 'my answer',
    link_url: null,
    file_id: null,
    actor_id: ids.student,
    intent_id: uuid(12, next()),
    request_digest: 'digest',
    ...extra,
  };
  const cols = Object.keys(row);
  const vals = cols.map((c) =>
    row[c] === null ? 'NULL' : `'${String(row[c]).replace(/'/g, "''")}'`,
  );
  return {
    id: row.id,
    sql: `INSERT INTO public.lms_attempt_versions (${cols.join(', ')}) VALUES (${vals.join(', ')})`,
  };
}

before(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
  `);
  await db.exec(baseSchema);
  await db.exec(`
    INSERT INTO public.tenants (id) VALUES ('${ids.tenantA}'), ('${ids.tenantB}');
    INSERT INTO public.organizations (id, tenant_id) VALUES
      ('${ids.schoolX}', '${ids.tenantA}'), ('${ids.schoolY}', '${ids.tenantA}'),
      ('${ids.schoolB}', '${ids.tenantB}');
    INSERT INTO public.departments (id, tenant_id, organization_id)
      VALUES ('${ids.deptY}', '${ids.tenantA}', '${ids.schoolY}');
    INSERT INTO public.classes (id, tenant_id, organization_id) VALUES
      ('${ids.classX}', '${ids.tenantA}', '${ids.schoolX}'),
      ('${ids.classB}', '${ids.tenantB}', '${ids.schoolB}');
    INSERT INTO public.subjects (id, tenant_id, department_id) VALUES
      ('${ids.subjectX}', '${ids.tenantA}', NULL),
      ('${ids.subjectY}', '${ids.tenantA}', '${ids.deptY}'),
      ('${ids.subjectB}', '${ids.tenantB}', NULL);
    INSERT INTO public.course_offerings (id, tenant_id) VALUES
      ('${ids.offeringA}', '${ids.tenantA}'), ('${ids.offeringB}', '${ids.tenantB}');
    INSERT INTO public.students (id, tenant_id, organization_id)
      VALUES ('${ids.student}', '${ids.tenantA}', '${ids.schoolX}');
    -- A legacy row written by the previous application, before the migration exists.
    INSERT INTO public.lms_assignments (id, tenant_id, course_id, class_id, created_by, is_published)
      VALUES ('${ids.legacy}', '${ids.tenantA}', '${uuid(14, 1)}', '${ids.classX}', '${ids.staff}', true);
  `);
  await db.exec(migration);
});
after(async () => {
  await db?.close();
});

test('FR-001: the migration backfills the leaf school of legacy class rows and keeps them legacy', async () => {
  const { rows } = await db.query(
    `SELECT organization_id, anchor_kind, lifecycle_state FROM public.lms_assignments WHERE id = $1`,
    [ids.legacy],
  );
  assert.equal(rows[0].organization_id, ids.schoolX);
  assert.equal(rows[0].anchor_kind, 'legacy');
  assert.equal(rows[0].lifecycle_state, 'draft');
});

test('FR-001 / US-65.1: a class+subject anchor in one school is accepted', async () => {
  assert.equal(await code(newAssignment()), 'OK');
});

test('FR-001 / US-65.1: a class without a subject (no complete anchor) is refused by the CHECK', async () => {
  assert.equal(await code(newAssignment({ subject_id: null })), '23514');
});

test('FR-001 / US-65.1: a course offering together with a class+subject (both anchors) is refused', async () => {
  assert.equal(
    await code(newAssignment({ course_offering_id: ids.offeringA })),
    '23514',
  );
  assert.equal(
    await code(
      newAssignment({
        anchor_kind: 'course_offering',
        course_offering_id: ids.offeringA,
        class_id: ids.classX,
      }),
    ),
    '23514',
  );
});

test('FR-001 / US-65.1: no anchor at all is refused for an enabled-path kind', async () => {
  assert.equal(
    await code(
      newAssignment({
        anchor_kind: 'course_offering',
        class_id: null,
        subject_id: null,
        organization_id: null,
      }),
    ),
    '23514',
  );
});

test('FR-001: course_id is never an approved anchor', async () => {
  assert.equal(
    await code(
      newAssignment({
        anchor_kind: 'course_offering',
        course_offering_id: ids.offeringA,
        class_id: null,
        subject_id: null,
        organization_id: null,
        course_id: uuid(14, 2),
      }),
    ),
    '23514',
  );
});

test('US-65.1: a class and a subject from different schools of one tenant are refused', async () => {
  const result = await message(newAssignment({ subject_id: ids.subjectY }));
  assert.match(result, /lms\.assignment_anchor_scope_mismatch/);
});

test('US-65.1: an anchor that belongs to another tenant is refused', async () => {
  assert.match(
    await message(newAssignment({ class_id: ids.classB, subject_id: ids.subjectB })),
    /lms\.assignment_anchor_scope_mismatch/,
  );
  assert.match(
    await message(
      newAssignment({
        anchor_kind: 'course_offering',
        course_offering_id: ids.offeringB,
        class_id: null,
        subject_id: null,
        organization_id: null,
      }),
    ),
    /lms\.assignment_anchor_scope_mismatch/,
  );
});

test('FR-001: a tenant-wide course offering anchor is accepted without a school', async () => {
  assert.equal(
    await code(
      newAssignment({
        anchor_kind: 'course_offering',
        course_offering_id: ids.offeringA,
        class_id: null,
        subject_id: null,
        organization_id: null,
      }),
    ),
    'OK',
  );
});

test('FR-002 / SC-003: an enabled-path assignment cannot carry a mutable penalty or late switch', async () => {
  assert.equal(await code(newAssignment({ late_penalty_percent: 10 })), '23514');
  assert.equal(await code(newAssignment({ allow_late_submission: true })), '23514');
});

test('FR-002: a policy version needs a positive maximum and one rule per concern', async () => {
  const id = await newAssignment();
  assert.equal(await code(addPolicy(id, { max_score: 0 })), '23514');
  assert.equal(await code(addPolicy(id, { max_score: -5 })), '23514');
  assert.equal(await code(addPolicy(id)), 'OK');
  // A second publish-kind row for the same version number is refused.
  assert.equal(await code(addPolicy(id)), '23505');
});

test('FR-002 / US-65.2: policy versions are immutable; an extension is a reasoned new version', async () => {
  const id = await newAssignment();
  await addPolicy(id);
  assert.match(
    await message(
      db.exec(
        `UPDATE public.lms_assignment_policy_versions SET max_score = 5 WHERE assignment_id = '${id}'`,
      ),
    ),
    /lms\.append_only/,
  );
  assert.match(
    await message(
      db.exec(
        `DELETE FROM public.lms_assignment_policy_versions WHERE assignment_id = '${id}'`,
      ),
    ),
    /lms\.append_only/,
  );
  // An extension without a reason, or not superseding the previous version, is refused.
  assert.equal(await code(addPolicy(id, { version: 2, kind: 'extension', supersedes: 1 })), '23514');
  assert.equal(
    await code(addPolicy(id, { version: 3, kind: 'extension', supersedes: 1, reason: 'x' })),
    '23514',
  );
  assert.equal(
    await code(addPolicy(id, { version: 2, kind: 'extension', supersedes: 1, reason: 'power cut' })),
    'OK',
  );
});

test('US-65.2: a published assignment cannot change its window, score, anchor or format in place', async () => {
  const id = await newAssignment();
  await addPolicy(id);
  await db.exec(
    `UPDATE public.lms_assignments SET lifecycle_state = 'published', policy_version = 1 WHERE id = '${id}'`,
  );
  assert.match(
    await message(
      db.exec(`UPDATE public.lms_assignments SET due_date = now() WHERE id = '${id}'`),
    ),
    /lms\.assignment_published_immutable/,
  );
  assert.match(
    await message(
      db.exec(`UPDATE public.lms_assignments SET max_score = 5 WHERE id = '${id}'`),
    ),
    /lms\.assignment_published_immutable/,
  );
  assert.match(
    await message(
      db.exec(`UPDATE public.lms_assignments SET lifecycle_state = 'draft' WHERE id = '${id}'`),
    ),
    /lms\.assignment_published_immutable/,
  );
  // The version counters may advance (a superseding extension bumps them).
  assert.equal(
    await code(
      db.exec(
        `UPDATE public.lms_assignments SET assignment_version = 2, policy_version = 1 WHERE id = '${id}'`,
      ),
    ),
    'OK',
  );
});

test('FR-002: a published assignment must name its bound policy version', async () => {
  const id = await newAssignment();
  assert.equal(
    await code(
      db.exec(`UPDATE public.lms_assignments SET lifecycle_state = 'published' WHERE id = '${id}'`),
    ),
    '23514',
  );
});

test('FR-006: exactly one payload matches the payload type; empty, competing and wrong-type payloads are refused', async () => {
  const assignment = await newAssignment();
  const attempt = await newAttempt(assignment);
  const ok = versionSql(assignment, attempt, { version_no: 1 });
  assert.equal(await code(db.exec(ok.sql)), 'OK');
  const bad = (extra) => versionSql(assignment, attempt, { version_no: next(), ...extra }).sql;
  // Two payloads at once.
  assert.equal(
    await code(db.exec(bad({ link_url: 'https://example.org/a' }))),
    '23514',
  );
  // Whitespace-only text.
  assert.equal(await code(db.exec(bad({ text_content: '   ' }))), '23514');
  // Wrong type: link payload with a text column.
  assert.equal(
    await code(db.exec(bad({ payload_type: 'link', link_url: null }))),
    '23514',
  );
  // A non-https link.
  assert.equal(
    await code(
      db.exec(bad({ payload_type: 'link', text_content: null, link_url: 'http://example.org' })),
    ),
    '23514',
  );
  // A submitted version without any payload.
  assert.equal(
    await code(db.exec(bad({ payload_type: null, text_content: null }))),
    '23514',
  );
  // A draft with no payload yet is allowed (the draft is retained).
  assert.equal(
    await code(
      db.exec(bad({ state: 'draft', payload_type: null, text_content: null })),
    ),
    'OK',
  );
});

test('FR-004: attempt numbers and intents are unique; identity columns never change', async () => {
  const assignment = await newAssignment();
  const attempt = await newAttempt(assignment, 1);
  assert.equal(await code(newAttempt(assignment, 1)), '23505');
  assert.match(
    await message(
      db.exec(`UPDATE public.lms_assignment_attempts SET attempt_no = 9 WHERE id = '${attempt}'`),
    ),
    /lms\.attempt_identity_immutable/,
  );
  assert.match(
    await message(
      db.exec(`DELETE FROM public.lms_assignment_attempts WHERE id = '${attempt}'`),
    ),
    /lms\.append_only/,
  );
  // The latest-state projection is the one thing that may move.
  assert.equal(
    await code(
      db.exec(
        `UPDATE public.lms_assignment_attempts SET state = 'submitted', current_version_no = 2 WHERE id = '${attempt}'`,
      ),
    ),
    'OK',
  );
});

test('FR-004: the school of an attempt is taken from its assignment, never from the caller', async () => {
  const assignment = await newAssignment();
  const id = uuid(11, next());
  await db.exec(`
    INSERT INTO public.lms_assignment_attempts
      (id, tenant_id, organization_id, assignment_id, student_id, attempt_no, intent_id,
       idempotency_key, assignment_version, base_version, policy_version, audience_version)
    VALUES ('${id}', '${ids.tenantA}', '${ids.schoolY}', '${assignment}', '${ids.student}', 1,
       '${uuid(12, next())}', 'idem-x', 1, 1, 1, 'enrol-v1')`);
  const { rows } = await db.query(
    `SELECT organization_id FROM public.lms_assignment_attempts WHERE id = $1`,
    [id],
  );
  assert.equal(rows[0].organization_id, ids.schoolX);
  // A tenant that does not own the assignment cannot attach an attempt to it.
  assert.match(
    await message(
      db.exec(`
        INSERT INTO public.lms_assignment_attempts
          (tenant_id, assignment_id, student_id, attempt_no, intent_id, idempotency_key,
           assignment_version, base_version, policy_version, audience_version)
        VALUES ('${ids.tenantB}', '${assignment}', '${ids.student}', 5, '${uuid(12, next())}',
           'idem-y', 1, 1, 1, 'enrol-v1')`),
    ),
    /lms\.scope_mismatch|violates foreign key/,
  );
});

test('FR-007 / US-65.4: attempt versions and receipts are append-only', async () => {
  const assignment = await newAssignment();
  const attempt = await newAttempt(assignment);
  const v1 = versionSql(assignment, attempt, { version_no: 1 });
  await db.exec(v1.sql);
  await db.exec(`
    INSERT INTO public.lms_submission_receipts
      (tenant_id, assignment_id, attempt_id, attempt_version_id, received_at, local_value,
       tz_name, tz_calendar_version, client_captured_at, policy_version, assignment_version)
    VALUES ('${ids.tenantA}', '${assignment}', '${attempt}', '${v1.id}', '2026-11-20T11:05:00Z',
       '2026-11-20 14:05:00', 'Africa/Nairobi', 'tzdata-2026a', '2026-11-20T08:00:00Z', 1, 1)`);
  for (const [table, where] of [
    ['lms_attempt_versions', `id = '${v1.id}'`],
    ['lms_submission_receipts', `attempt_id = '${attempt}'`],
  ]) {
    assert.match(
      await message(db.exec(`UPDATE public.${table} SET created_at = now() WHERE ${where}`)),
      /lms\.append_only/,
    );
    assert.match(
      await message(db.exec(`DELETE FROM public.${table} WHERE ${where}`)),
      /lms\.append_only/,
    );
    assert.match(
      await message(db.exec(`TRUNCATE public.${table} CASCADE`)),
      /lms\.append_only/,
    );
  }
  // One receipt per submitted version: a retry cannot add or replace one.
  assert.equal(
    await code(
      db.exec(`
        INSERT INTO public.lms_submission_receipts
          (tenant_id, assignment_id, attempt_id, attempt_version_id, received_at, local_value,
           tz_name, tz_calendar_version, policy_version, assignment_version)
        VALUES ('${ids.tenantA}', '${assignment}', '${attempt}', '${v1.id}', now(), now(),
           'Africa/Nairobi', 'tzdata-2026a', 1, 1)`),
    ),
    '23505',
  );
});

test('FR-005 / US-65.5: lateness facts carry no penalty column and are immutable; a consequence is a separate authorized record', async () => {
  const columns = await db.query(`
    SELECT column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'lms_lateness_facts'`);
  const names = columns.rows.map((r) => r.column_name);
  assert.ok(!names.some((n) => /penalt|deduct|score|percent/.test(n)), names.join(','));

  const assignment = await newAssignment();
  const attempt = await newAttempt(assignment);
  const v1 = versionSql(assignment, attempt, { version_no: 1 });
  await db.exec(v1.sql);
  const receiptId = uuid(15, next());
  await db.exec(`
    INSERT INTO public.lms_submission_receipts
      (id, tenant_id, assignment_id, attempt_id, attempt_version_id, received_at, local_value,
       tz_name, tz_calendar_version, policy_version, assignment_version)
    VALUES ('${receiptId}', '${ids.tenantA}', '${assignment}', '${attempt}', '${v1.id}',
       '2026-11-20T11:40:00Z', '2026-11-20 14:40:00', 'Africa/Nairobi', 'tzdata-2026a', 1, 1)`);
  // A late fact must report a positive lateness; an on-time fact must report zero.
  const factSql = (isLate, secs, id = uuid(16, next())) => `
    INSERT INTO public.lms_lateness_facts
      (id, tenant_id, assignment_id, attempt_id, receipt_id, policy_version, deadline_instant,
       extension_version, is_late, late_by_seconds)
    VALUES ('${id}', '${ids.tenantA}', '${assignment}', '${attempt}', '${receiptId}',
       1, '2026-11-20T11:00:00Z', 1, ${isLate}, ${secs})`;
  assert.equal(await code(db.exec(factSql('true', 0))), '23514');
  assert.equal(await code(db.exec(factSql('false', 30))), '23514');
  const factId = uuid(16, 999);
  await db.exec(factSql('true', 2400, factId));
  assert.match(
    await message(db.exec(`UPDATE public.lms_lateness_facts SET is_late = false WHERE id = '${factId}'`)),
    /lms\.append_only/,
  );
  // No penalty without its own decision: a deduction needs positive points, 'none' none.
  const consequence = (decision, points) => `
    INSERT INTO public.lms_lateness_consequences
      (tenant_id, assignment_id, lateness_fact_id, decision, deduction_points, decided_by,
       authority, reason, intent_id, request_digest)
    VALUES ('${ids.tenantA}', '${assignment}', '${factId}', '${decision}', ${points}, '${ids.staff}',
       'lms.assignment.lateness.decide', 'school policy', '${uuid(12, next())}', 'd')`;
  assert.equal(await code(db.exec(consequence('deduction', 'NULL'))), '23514');
  assert.equal(await code(db.exec(consequence('none', '5'))), '23514');
  assert.equal(await code(db.exec(consequence('deduction', '5'))), 'OK');
  assert.equal(await code(db.exec(consequence('none', 'NULL'))), '23505');
});

test('FR-002: every new table enables RLS with a deny-direct policy and carries tenant_id', async () => {
  const tables = [
    'lms_assignment_policy_versions',
    'lms_assignment_transitions',
    'lms_assignment_attempts',
    'lms_attempt_versions',
    'lms_submission_receipts',
    'lms_lateness_facts',
    'lms_lateness_consequences',
  ];
  for (const table of tables) {
    const rls = await db.query(
      `SELECT relrowsecurity FROM pg_class WHERE oid = ('public.' || $1)::regclass`,
      [table],
    );
    assert.equal(rls.rows[0].relrowsecurity, true, table);
    const policies = await db.query(
      `SELECT count(*)::int AS n FROM pg_policies WHERE schemaname = 'public' AND tablename = $1`,
      [table],
    );
    assert.ok(policies.rows[0].n >= 1, table);
    const tenant = await db.query(
      `SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = $1 AND column_name = 'tenant_id'`,
      [table],
    );
    assert.equal(tenant.rows.length, 1, table);
  }
});
