// Run: node --test supabase/migrations/tests/employment_findings.test.mjs
// Applies the real employment migrations to PGlite and proves the FR-009 database
// guarantees: one finding per tenant intent, a bounded evidence version and notice
// reference, the declared outcomes only, correction lineage that stays within the same
// staff member and tenant, append-only rows, and RLS on.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationsDir = join(here, '..');
const openDbs = [];

const TENANT = '10000000-0000-4000-8000-000000000001';
const TENANT_B = '10000000-0000-4000-8000-000000000002';
const ORG = '70000000-0000-4000-8000-000000000001';
const STAFF = '80000000-0000-4000-8000-000000000001';
const STAFF_B = '80000000-0000-4000-8000-000000000002';
const COMPLAINT = '90000000-0000-4000-8000-000000000001';
const OFFICER = 'a0000000-0000-4000-8000-000000000001';
const INTENT = 'f0000000-0000-4000-8000-000000000001';

const baseSchema = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.organizations (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  CREATE TABLE public.staff (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES public.tenants(id));
  INSERT INTO public.tenants (id) VALUES ('${TENANT}'), ('${TENANT_B}');
  INSERT INTO public.organizations (id, tenant_id) VALUES ('${ORG}', '${TENANT}');
  INSERT INTO public.staff (id, tenant_id) VALUES ('${STAFF}', '${TENANT}'), ('${STAFF_B}', '${TENANT}');
`;

async function migrated() {
  const db = new PGlite();
  openDbs.push(db);
  await db.exec(baseSchema);
  const wanted = [
    'employment_protected_transitions.sql',
    'employment_complaint_intake.sql',
    'employment_findings.sql',
  ];
  const files = (await readdir(migrationsDir)).filter((f) =>
    wanted.some((w) => f.endsWith(`_${w}`)),
  );
  assert.equal(files.length, 3, 'all three employment migrations must exist');
  for (const file of files.sort()) {
    await db.exec(await readFile(join(migrationsDir, file), 'utf8'));
  }
  // Complaint parent rows are needed for the complaint foreign key.
  await db.query(
    `INSERT INTO public.employment_complaints
       (id, tenant_id, organization_id, complainant_staff_id, intent_id, category, allegation_ref)
     VALUES ($1, $2, $3, $4, $5, 'workplace_grievance', 'ref-1')`,
    [COMPLAINT, TENANT, ORG, STAFF_B, 'f0000000-0000-4000-8000-0000000000c1'],
  );
  return db;
}

function insertFinding(db, over = {}) {
  const row = {
    tenant: TENANT,
    staff: STAFF,
    intent: INTENT,
    outcome: 'upheld',
    evidence: 'evidence-v1',
    notice: 'notice-1',
    supersedes: null,
    complaint: null,
    ...over,
  };
  return db.query(
    `INSERT INTO public.employment_findings
       (tenant_id, organization_id, staff_id, intent_id, outcome, evidence_version_ref,
        notice_ref, finding_officer_id, supersedes_finding_id, complaint_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id`,
    [
      row.tenant,
      ORG,
      row.staff,
      row.intent,
      row.outcome,
      row.evidence,
      row.notice,
      OFFICER,
      row.supersedes,
      row.complaint,
    ],
  );
}

async function rejects(promise, pattern) {
  await assert.rejects(promise, (error) => {
    assert.match(String(error.message), pattern);
    return true;
  });
}

after(async () => {
  for (const db of openDbs) await db.close();
});

test('FR-009 a repeated finding intent in one tenant cannot create a second finding', async () => {
  const db = await migrated();
  await insertFinding(db);
  await rejects(insertFinding(db), /employment_findings_intent_key/);
});

test('FR-009 a finding cites a bounded evidence version and notice and a declared outcome', async () => {
  const db = await migrated();
  await rejects(
    insertFinding(db, { intent: 'f0000000-0000-4000-8000-000000000002', evidence: '  ' }),
    /evidence_version_ref_check/,
  );
  await rejects(
    insertFinding(db, { intent: 'f0000000-0000-4000-8000-000000000003', notice: '' }),
    /notice_ref_check/,
  );
  await rejects(
    insertFinding(db, { intent: 'f0000000-0000-4000-8000-000000000004', outcome: 'sanction' }),
    /outcome_check/,
  );
});

test('FR-009 a correction must supersede a finding of the same staff member and tenant', async () => {
  const db = await migrated();
  const original = await insertFinding(db);
  const id = original.rows[0].id;
  // Same staff, same tenant: lineage is accepted.
  await insertFinding(db, {
    intent: 'f0000000-0000-4000-8000-000000000005',
    supersedes: id,
  });
  // A different staff member cannot be corrected through this finding.
  await rejects(
    insertFinding(db, {
      intent: 'f0000000-0000-4000-8000-000000000006',
      staff: STAFF_B,
      supersedes: id,
    }),
    /employment_findings_supersedes_fk/,
  );
});

test('FR-009 a finding cites a complaint of its own tenant only', async () => {
  const db = await migrated();
  await rejects(
    insertFinding(db, {
      tenant: TENANT_B,
      staff: STAFF,
      intent: 'f0000000-0000-4000-8000-000000000007',
      complaint: COMPLAINT,
    }),
    /employment_findings_complaint_fk/,
  );
});

test('FR-009 findings are append-only and the table enables RLS', async () => {
  const db = await migrated();
  await insertFinding(db);
  await rejects(
    db.query(`UPDATE public.employment_findings SET outcome = 'not_upheld'`),
    /append-only/,
  );
  await rejects(db.query(`DELETE FROM public.employment_findings`), /append-only/);
  const rls = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'employment_findings'`,
  );
  assert.deepEqual(
    rls.rows.map((r) => r.relrowsecurity),
    [true],
  );
});
