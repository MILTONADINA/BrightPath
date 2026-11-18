// Clauses: FR-004 (feature 66, BP-BLUEPRINT-0628-001) and INV-VERIFY-002.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after, before } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * FR-004 provenance over the REAL assignment-model DDL (20261110124338 with its
 * fixture base schema), not stand-ins: 20261118180000 / 180020 / 180110 apply on
 * top of it, the identity and append-only guards still hold, an UPDATE on an
 * attempt advances version_no through the bump trigger, a receipt insert must name
 * its operation, and the accommodation pointer is a real uuid foreign key.
 */
const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '..');
const read = (name) => readFile(join(dir, name), 'utf8');

const uuid = (kind, n) => `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ids = {
  tenantA: uuid(1, 1),
  schoolX: uuid(2, 1),
  classX: uuid(4, 1),
  subjectX: uuid(5, 1),
  student: uuid(7, 1),
  staff: uuid(8, 1),
  assignment: uuid(10, 1),
  attempt: uuid(11, 1),
  version: uuid(13, 1),
  partition: uuid(20, 1),
};
let db;
const message = async (promise) => {
  try {
    await promise;
    return null;
  } catch (error) {
    return String(error.message);
  }
};

before(async () => {
  db = new PGlite();
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;');
  await db.exec(await readFile(join(here, 'fixtures', 'lms_assignment_model_base_schema.sql'), 'utf8'));
  await db.exec(`
    INSERT INTO public.tenants (id) VALUES ('${ids.tenantA}');
    INSERT INTO public.organizations (id, tenant_id) VALUES ('${ids.schoolX}', '${ids.tenantA}');
    INSERT INTO public.classes (id, tenant_id, organization_id) VALUES ('${ids.classX}', '${ids.tenantA}', '${ids.schoolX}');
    INSERT INTO public.subjects (id, tenant_id, department_id) VALUES ('${ids.subjectX}', '${ids.tenantA}', NULL);
    INSERT INTO public.students (id, tenant_id, organization_id) VALUES ('${ids.student}', '${ids.tenantA}', '${ids.schoolX}');`);
  await db.exec(await read('20261110124338_lms_assignment_model.sql'));
  // Shape of the partition table from 20261110124334 (only the columns the FK and the precondition read).
  await db.exec(`
    CREATE TABLE public.lms_accommodation_partitions (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL);
    -- 180110 also converts the quiz ref; the quiz model is proved by lms_version_provenance.test.mjs.
    CREATE TABLE public.lms_quiz_policy_versions (id uuid PRIMARY KEY, tenant_id uuid NOT NULL,
      accommodation_policy_ref text NOT NULL CHECK (btrim(accommodation_policy_ref) <> ''));
    INSERT INTO public.lms_accommodation_partitions VALUES ('${ids.partition}', '${ids.tenantA}', '${ids.schoolX}');`);
  for (const name of [
    '20261118180000_lms_provenance_version_bump_fn.sql',
    '20261118180020_lms_provenance_lms_assignment_model.sql',
    '20261118180110_lms_accommodation_refs_partition_pointer.sql',
  ]) {
    await db.exec(await read(name));
  }
  await db.exec(`
    INSERT INTO public.lms_assignments (id, tenant_id, anchor_kind, organization_id, class_id, subject_id, created_by)
      VALUES ('${ids.assignment}', '${ids.tenantA}', 'class_subject', '${ids.schoolX}', '${ids.classX}', '${ids.subjectX}', '${ids.staff}');`);
});
after(async () => {
  await db?.close();
});

const policySql = (ref, operation = `'lms.assignment.policy.write'`, assignment = ids.assignment) => `
  INSERT INTO public.lms_assignment_policy_versions
    (tenant_id, assignment_id, version, kind, max_score, score_unit, score_precision, due_local,
     tz_name, tz_calendar_version, due_instant, submission_format, text_max_chars, attempts_allowed,
     accommodation_rule_ref, extension_rule_ref, lateness_rule_ref, correction_rule_ref,
     appeal_rule_ref, created_by, operation_id)
  VALUES ('${ids.tenantA}', '${assignment}', 1, 'publish', 100, 'points', 2,
     '2026-11-20 14:00:00', 'Africa/Nairobi', 'tzdata-2026a', '2026-11-20T11:00:00Z', 'text_entry',
     50000, 2, ${ref}, 'ext-v1', 'none', 'corr-v1', 'appeal-v1', '${ids.staff}', ${operation})`;

test('FR-004: a policy version names its operation and points at a real accommodation partition', async () => {
  assert.equal(await message(db.exec(policySql(`'${ids.partition}'`))), null);
  const other = uuid(10, 2);
  await db.exec(`
    INSERT INTO public.lms_assignments (id, tenant_id, anchor_kind, organization_id, class_id, subject_id, created_by)
      VALUES ('${other}', '${ids.tenantA}', 'class_subject', '${ids.schoolX}', '${ids.classX}', '${ids.subjectX}', '${ids.staff}');`);
  assert.match(await message(db.exec(policySql(`'extra time 25%'`, undefined, other))), /invalid input syntax for type uuid/);
  assert.match(await message(db.exec(policySql(`'${uuid(20, 9)}'`, undefined, other))), /foreign key/);
  assert.match(await message(db.exec(policySql(`'${ids.partition}'`, 'NULL', other))), /null value in column "operation_id"/);
});

test('FR-004: an attempt UPDATE advances version_no via the trigger; identity guards still hold', async () => {
  await db.exec(`
    INSERT INTO public.lms_assignment_attempts
      (id, tenant_id, assignment_id, student_id, attempt_no, intent_id, idempotency_key,
       assignment_version, base_version, policy_version, audience_version)
    VALUES ('${ids.attempt}', '${ids.tenantA}', '${ids.assignment}', '${ids.student}', 1,
       '${uuid(12, 1)}', 'idem-1', 1, 1, 1, 'enrol-v1')`);
  const before = await db.query(`SELECT version_no FROM public.lms_assignment_attempts WHERE id = $1`, [ids.attempt]);
  assert.equal(before.rows[0].version_no, 1);
  await db.exec(`UPDATE public.lms_assignment_attempts SET updated_at = now() WHERE id = '${ids.attempt}'`);
  await db.exec(`UPDATE public.lms_assignment_attempts SET updated_at = now(), version_no = 50 WHERE id = '${ids.attempt}'`);
  const afterRows = await db.query(`SELECT version_no FROM public.lms_assignment_attempts WHERE id = $1`, [ids.attempt]);
  assert.equal(afterRows.rows[0].version_no, 3);
  assert.match(
    (await message(db.exec(`UPDATE public.lms_assignment_attempts SET attempt_no = 2 WHERE id = '${ids.attempt}'`))) ?? '',
    /lms\.append_only|identity/,
  );
});

test('FR-004: a submission receipt must name its operation; the append-only guard still refuses UPDATE', async () => {
  await db.exec(`
    INSERT INTO public.lms_attempt_versions
      (id, tenant_id, assignment_id, attempt_id, version_no, state, payload_type, text_content,
       actor_id, intent_id, request_digest)
    VALUES ('${ids.version}', '${ids.tenantA}', '${ids.assignment}', '${ids.attempt}', 1, 'submitted',
       'text', 'my answer', '${ids.student}', '${uuid(12, 2)}', 'digest')`);
  const receipt = (operation) => `
    INSERT INTO public.lms_submission_receipts
      (tenant_id, assignment_id, attempt_id, attempt_version_id, received_at, local_value,
       tz_name, tz_calendar_version, client_captured_at, policy_version, assignment_version, operation_id)
    VALUES ('${ids.tenantA}', '${ids.assignment}', '${ids.attempt}', '${ids.version}', '2026-11-20T11:05:00Z',
       '2026-11-20 14:05:00', 'Africa/Nairobi', 'tzdata-2026a', '2026-11-20T08:00:00Z', 1, 1, ${operation})`;
  assert.match((await message(db.exec(receipt('NULL')))) ?? '', /null value in column "operation_id"/);
  assert.equal(await message(db.exec(receipt(`'lms.assignment.submission.receipt'`))), null);
  const row = await db.query(`SELECT version_no, operation_id FROM public.lms_submission_receipts`);
  assert.deepEqual(row.rows[0], { version_no: 1, operation_id: 'lms.assignment.submission.receipt' });
  assert.match(
    (await message(db.exec(`UPDATE public.lms_submission_receipts SET created_at = now()`))) ?? '',
    /lms\.append_only/,
  );
});
