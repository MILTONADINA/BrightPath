import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-LEAD-CAPTURE-001 / BP-LEAD-FOLLOWUP-001 / BP-LEAD-CONVERSION-IDENTITY-001
// (FR-013 to FR-015, features/feature-04-admissions.md). Applies the lead migration
// to in-process PGlite and proves: the lead policy has no default row, one lead per
// contact digest, captured fields are immutable, a lead is deleted only after its
// retention ends, follow-ups are append-only, and one lead converts to one application.
const thisDirectory = dirname(fileURLToPath(import.meta.url));
const migration = join(thisDirectory, '..', '20261110173951_admission_leads.sql');

const TENANT = '10000000-0000-0000-0000-00000000fd13';
const SCHOOL = '20000000-0000-0000-0000-00000000fd13';
const APPLICATION = '30000000-0000-0000-0000-00000000fd13';
const SECOND_APPLICATION = '30000000-0000-0000-0000-00000000fd14';
const OWNER = '50000000-0000-0000-0000-00000000fd13';
const DIGEST = 'a'.repeat(64);

const openDatabases = [];

after(async () => {
  for (const database of openDatabases) await database.close();
});

async function setupDatabase() {
  const database = new PGlite();
  openDatabases.push(database);
  await database.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE TABLE tenants (id uuid PRIMARY KEY);
    CREATE TABLE organizations (id uuid PRIMARY KEY);
    CREATE TABLE public.admission_applications (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      organization_id uuid NOT NULL,
      state varchar(40) NOT NULL DEFAULT 'SUBMITTED'
        CHECK (state IN ('SUBMITTED', 'UNDER_REVIEW', 'DECIDED', 'OFFERED', 'ACCEPTED', 'DECLINED', 'WITHDRAWN', 'EXPIRED')),
      UNIQUE (tenant_id, organization_id, id)
    );
    CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid
      LANGUAGE sql STABLE AS \$\$ SELECT NULL::uuid \$\$;
    CREATE FUNCTION public.is_platform_admin() RETURNS boolean
      LANGUAGE sql STABLE AS \$\$ SELECT false \$\$;
    INSERT INTO tenants (id) VALUES ('${TENANT}');
    INSERT INTO organizations (id) VALUES ('${SCHOOL}');
    INSERT INTO public.admission_applications (id, tenant_id, organization_id) VALUES
      ('${APPLICATION}', '${TENANT}', '${SCHOOL}'),
      ('${SECOND_APPLICATION}', '${TENANT}', '${SCHOOL}');
  `);
  await database.exec(await readFile(migration, 'utf8'));
  return database;
}

const policy = `
  INSERT INTO public.admission_lead_policies
    (tenant_id, organization_id, purpose, version, allowed_channels, notice_version,
     lawful_basis_ref, retention_days, max_pending_leads, published_by)
  VALUES ('${TENANT}', '${SCHOOL}', 'ADMISSIONS_ENQUIRY', 1, ARRAY['EMAIL'], 'notice-1',
          'basis-ref-1', 30, 50, '${OWNER}')`;

async function seedLead(database, retention = "now() + interval '30 days'", received = 'now()') {
  await database.exec(policy);
  const { rows } = await database.query(`
    INSERT INTO public.admission_leads
      (tenant_id, organization_id, policy_id, policy_version, purpose, channel, contact_name,
       contact_value, intake_digest, received_at, retention_expires_at)
    SELECT '${TENANT}', '${SCHOOL}', id, 1, 'ADMISSIONS_ENQUIRY', 'EMAIL', 'Visitor',
           'visitor@example.test', '${DIGEST}', ${received}, ${retention}
    FROM public.admission_lead_policies RETURNING id`);
  return rows[0].id;
}

const followUp = (lead, intent, disposition = 'CONTACTED') => `
  INSERT INTO public.admission_lead_followups
    (tenant_id, organization_id, lead_id, assigned_owner_id, recorded_by, purpose, channel, disposition, intent_id)
  VALUES ('${TENANT}', '${SCHOOL}', '${lead}', '${OWNER}', '${OWNER}', 'ADMISSIONS_ENQUIRY', 'EMAIL', '${disposition}', '${intent}')`;

test('BP-LEAD-CAPTURE-001 (FR-013): no lead policy exists by default, and a policy is append-only', async () => {
  const database = await setupDatabase();
  const { rows } = await database.query('SELECT count(*)::int AS n FROM public.admission_lead_policies');
  assert.equal(rows[0].n, 0);

  await database.exec(policy);
  await assert.rejects(database.exec("UPDATE public.admission_lead_policies SET retention_days = 999"));
  await assert.rejects(database.exec('DELETE FROM public.admission_lead_policies'));
  await assert.rejects(database.exec(policy.replace('30, 50', '0, 50')));
});

test('BP-LEAD-CAPTURE-001 (FR-013): one lead per contact digest, captured fields immutable, state moves once', async () => {
  const database = await setupDatabase();
  const lead = await seedLead(database);

  await assert.rejects(
    database.exec(`
      INSERT INTO public.admission_leads
        (tenant_id, organization_id, policy_id, policy_version, purpose, channel, contact_name,
         contact_value, intake_digest, retention_expires_at)
      SELECT '${TENANT}', '${SCHOOL}', id, 1, 'ADMISSIONS_ENQUIRY', 'EMAIL', 'Again', 'again@example.test',
             '${DIGEST}', now() + interval '1 day' FROM public.admission_lead_policies`),
  );
  await assert.rejects(database.exec(`UPDATE public.admission_leads SET contact_value = 'other@example.test' WHERE id = '${lead}'`));
  await database.exec(`UPDATE public.admission_leads SET lead_state = 'CLOSED' WHERE id = '${lead}'`);
  await assert.rejects(database.exec(`UPDATE public.admission_leads SET lead_state = 'PENDING_FOLLOW_UP' WHERE id = '${lead}'`));
});

test('BP-LEAD-CAPTURE-001 (FR-013): a lead is deleted only after retention ends, taking its follow-ups with it', async () => {
  const database = await setupDatabase();
  const lead = await seedLead(database);
  await database.exec(followUp(lead, 'intent-fd13-followup-01'));

  await assert.rejects(database.exec(`DELETE FROM public.admission_leads WHERE id = '${lead}'`));

  const expired = await setupDatabase();
  const old = await seedLead(expired, "now() - interval '1 day'", "now() - interval '31 days'");
  await expired.exec(followUp(old, 'intent-fd13-followup-02'));
  await expired.exec(`DELETE FROM public.admission_leads WHERE id = '${old}'`);
  const { rows } = await expired.query('SELECT count(*)::int AS n FROM public.admission_lead_followups');
  assert.equal(rows[0].n, 0);
});

test('BP-LEAD-FOLLOWUP-001 (FR-015): follow-ups are append-only, one per intent, with a closed disposition set', async () => {
  const database = await setupDatabase();
  const lead = await seedLead(database);
  await database.exec(followUp(lead, 'intent-fd13-followup-03', 'PROVIDER_TIMEOUT'));

  await assert.rejects(database.exec(followUp(lead, 'intent-fd13-followup-03')));
  await assert.rejects(database.exec(followUp(lead, 'intent-fd13-followup-04', 'MARKETING_OPT_IN')));
  await assert.rejects(database.exec("UPDATE public.admission_lead_followups SET disposition = 'CONTACTED'"));
  await assert.rejects(database.exec('DELETE FROM public.admission_lead_followups'));
});

test('BP-LEAD-CONVERSION-IDENTITY-001 (FR-014): one lead yields one application lineage and the lineage is append-only', async () => {
  const database = await setupDatabase();
  const lead = await seedLead(database);
  const conversion = (application, intent) => `
    INSERT INTO public.admission_lead_conversions
      (tenant_id, organization_id, lead_id, application_id, converted_by, intent_id)
    VALUES ('${TENANT}', '${SCHOOL}', '${lead}', '${application}', '${OWNER}', '${intent}')`;
  await database.exec(conversion(APPLICATION, 'intent-fd13-convert-01'));

  await assert.rejects(database.exec(conversion(SECOND_APPLICATION, 'intent-fd13-convert-02')));
  await assert.rejects(database.exec("UPDATE public.admission_lead_conversions SET converted_by = gen_random_uuid()"));
  await assert.rejects(database.exec('DELETE FROM public.admission_lead_conversions'));
  await assert.rejects(database.exec(`DELETE FROM public.admission_applications WHERE id = '${APPLICATION}'`));
});

test('BP-LEAD-CONVERSION-IDENTITY-001 (FR-014): a converted lead may be a DRAFT application and no other new state is admitted', async () => {
  const database = await setupDatabase();
  const insert = (state) => `
    INSERT INTO public.admission_applications (tenant_id, organization_id, state)
    VALUES ('${TENANT}', '${SCHOOL}', '${state}')`;
  await database.exec(insert('DRAFT'));
  await database.exec(insert('SUBMITTED'));
  await assert.rejects(database.exec(insert('LEAD')));
});

test('BP-LEAD-CAPTURE-001 (FR-013): RLS is enabled on every lead table', async () => {
  const database = await setupDatabase();
  const { rows } = await database.query(`
    SELECT relname FROM pg_class
    WHERE relname IN ('admission_lead_policies', 'admission_leads', 'admission_lead_followups', 'admission_lead_conversions')
      AND NOT relrowsecurity`);
  assert.deepEqual(rows, []);
});
