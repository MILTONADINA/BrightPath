import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-ADMISSION-DECIDE-001 (FR-004, features/feature-04-admissions.md). Applies
// the FR-002 parent, the FR-003 review and this migration to in-process PGlite.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migrations = [
  '20261110124212_admission_evidence_requests.sql',
  '20261110124220_admission_reviews.sql',
  '20261110124226_admission_decisions.sql',
].map((name) => join(thisDirectory, '..', name));

const TENANT = '10000000-0000-0000-0000-000000000006';
const OTHER_SCHOOL = '20000000-0000-0000-0000-000000000007';
const SCHOOL = '20000000-0000-0000-0000-000000000006';
const APPLICATION = '30000000-0000-0000-0000-000000000006';
const DECIDER = '50000000-0000-0000-0000-000000000006';

const openDatabases = [];

after(async () => {
  for (const database of openDatabases) await database.close();
});

async function setupDatabase({ withDecisionMigration }) {
  const database = new PGlite();
  openDatabases.push(database);
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE organizations (id uuid PRIMARY KEY);
    CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid
      LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
    CREATE FUNCTION public.is_platform_admin() RETURNS boolean
      LANGUAGE sql STABLE AS $$ SELECT false $$;
    INSERT INTO tenants (id) VALUES ('${TENANT}');
    INSERT INTO organizations (id) VALUES ('${SCHOOL}'), ('${OTHER_SCHOOL}');
  `);
  for (const file of migrations.slice(0, withDecisionMigration ? 3 : 2)) {
    await database.exec(await readFile(file, 'utf8'));
  }
  if (!withDecisionMigration) return database;
  await database.exec(`
    INSERT INTO public.admission_applications (id, tenant_id, organization_id, state)
      VALUES ('${APPLICATION}', '${TENANT}', '${SCHOOL}', 'UNDER_REVIEW');
  `);
  return database;
}

async function expectRejected(promise) {
  await assert.rejects(promise);
}

const DECISION = (intent, outcome = 'ADMIT', school = SCHOOL) => `
  INSERT INTO public.admission_decisions
    (tenant_id, organization_id, application_id, decided_by, outcome, reasons, base_versions, intent_id)
    VALUES ('${TENANT}', '${school}', '${APPLICATION}', '${DECIDER}', '${outcome}',
      '["Meets published criteria"]'::jsonb, '{"application_version": 1}'::jsonb, '${intent}');`;

test('BP-ADMISSION-DECIDE-001: migration enables RLS on the decision table', async () => {
  const database = await setupDatabase({ withDecisionMigration: true });
  const result = await database.query(
    `SELECT relrowsecurity FROM pg_class WHERE relname = 'admission_decisions'`,
  );
  assert.equal(result.rows[0].relrowsecurity, true);
});

test('BP-ADMISSION-DECIDE-001: one reasoned decision is recorded against the cited application', async () => {
  const database = await setupDatabase({ withDecisionMigration: true });
  await database.exec(DECISION('intent-decision-0001'));
  const result = await database.query(
    `SELECT outcome, notice_state, reasons->>0 AS reason
       FROM public.admission_decisions WHERE intent_id = 'intent-decision-0001'`,
  );
  assert.deepEqual(result.rows[0], {
    outcome: 'ADMIT',
    notice_state: 'PENDING',
    reason: 'Meets published criteria',
  });
});

test('BP-ADMISSION-DECIDE-001: a decision without a stated reason is refused', async () => {
  const database = await setupDatabase({ withDecisionMigration: true });
  await expectRejected(
    database.exec(`
      INSERT INTO public.admission_decisions
        (tenant_id, organization_id, application_id, decided_by, outcome, reasons, base_versions, intent_id)
        VALUES ('${TENANT}', '${SCHOOL}', '${APPLICATION}', '${DECIDER}', 'REJECT',
          '[]'::jsonb, '{"application_version": 1}'::jsonb, 'intent-decision-0002');`),
  );
});

test('BP-ADMISSION-DECIDE-001: a recorded decision cannot be changed or deleted', async () => {
  const database = await setupDatabase({ withDecisionMigration: true });
  await database.exec(DECISION('intent-decision-0003'));
  await expectRejected(
    database.exec(
      `UPDATE public.admission_decisions SET outcome = 'REJECT' WHERE intent_id = 'intent-decision-0003'`,
    ),
  );
  await expectRejected(
    database.exec(
      `DELETE FROM public.admission_decisions WHERE intent_id = 'intent-decision-0003'`,
    ),
  );
});

test('BP-ADMISSION-DECIDE-001: a failed notice can be retried without a second decision', async () => {
  const database = await setupDatabase({ withDecisionMigration: true });
  await database.exec(DECISION('intent-decision-0004'));
  await database.exec(`
    UPDATE public.admission_decisions SET notice_state = 'FAILED'
      WHERE intent_id = 'intent-decision-0004';
    UPDATE public.admission_decisions SET notice_state = 'DELIVERED'
      WHERE intent_id = 'intent-decision-0004';
  `);
  const result = await database.query(
    `SELECT notice_state FROM public.admission_decisions WHERE intent_id = 'intent-decision-0004'`,
  );
  assert.equal(result.rows[0].notice_state, 'DELIVERED');
});

test('BP-ADMISSION-DECIDE-001: an application has one decision and a replayed intent cannot add another', async () => {
  const database = await setupDatabase({ withDecisionMigration: true });
  await database.exec(DECISION('intent-decision-0005'));
  await expectRejected(database.exec(DECISION('intent-decision-0006', 'REJECT')));
  await expectRejected(database.exec(DECISION('intent-decision-0005', 'REJECT')));
});

test('BP-ADMISSION-DECIDE-001: a decision cannot cite an application in another school', async () => {
  const database = await setupDatabase({ withDecisionMigration: true });
  await expectRejected(database.exec(DECISION('intent-decision-0007', 'ADMIT', OTHER_SCHOOL)));
});

test('BP-ADMISSION-DECIDE-001: no score column exists, so a score cannot be the decision basis', async () => {
  const database = await setupDatabase({ withDecisionMigration: true });
  const result = await database.query(
    `SELECT column_name FROM information_schema.columns
       WHERE table_name = 'admission_decisions' AND column_name ~ '(score|rank|waitlist|placement)'`,
  );
  assert.deepEqual(result.rows, []);
});

test('BP-ADMISSION-DECIDE-001: without the decision migration the table does not exist (control)', async () => {
  const database = await setupDatabase({ withDecisionMigration: false });
  await expectRejected(database.exec(`SELECT 1 FROM public.admission_decisions`));
});
