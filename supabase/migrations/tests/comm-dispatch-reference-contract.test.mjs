import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const tenant = '11111111-1111-4111-8111-111111111111';
const school = '22222222-2222-4222-8222-222222222222';
const otherSchool = '22222222-2222-4222-8222-222222222223';
const sender = '33333333-3333-4333-8333-333333333333';
const conversation = '44444444-4444-4444-8444-444444444444';
const audience = '55555555-5555-4555-8555-555555555555';
const relationship = '66666666-6666-4666-8666-666666666666';
const otherRelationship = '66666666-6666-4666-8666-666666666667';

test('FR-023 BP-BLUEPRINT-0301-R02-AC-001 BP-BLUEPRINT-0478-R04-AC-001 audience references have RLS, same-scope membership and immutable definitions', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE public.tenants (id uuid PRIMARY KEY);
      CREATE TABLE public.organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, UNIQUE(id, tenant_id));
      CREATE TABLE public.conversations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
      CREATE TABLE public.comm_recipient_relationships (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
      CREATE TABLE public.comm_outbox (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, organization_id uuid NOT NULL, message_id uuid);
      INSERT INTO public.tenants VALUES ('${tenant}');
      INSERT INTO public.organizations VALUES ('${school}', '${tenant}'), ('${otherSchool}', '${tenant}');
      INSERT INTO public.conversations VALUES ('${conversation}', '${tenant}');
      INSERT INTO public.comm_recipient_relationships VALUES ('${relationship}', '${tenant}'), ('${otherRelationship}', '${tenant}');
    `);
    for (const file of ['20261209100100_comm_dispatch_messages.sql', '20261209100200_comm_dispatch_reference_contract.sql']) {
      await db.exec(await readFile(new URL(`../${file}`, import.meta.url), 'utf8'));
    }
    await db.exec(`INSERT INTO public.comm_dispatch_audiences (id, tenant_id, organization_id, sender_principal_id, conversation_id, purpose, locale)
      VALUES ('${audience}', '${tenant}', '${school}', '${sender}', '${conversation}', 'guardian_messaging', 'en')`);
    await db.exec(`INSERT INTO public.comm_dispatch_audience_members VALUES ('${tenant}', '${school}', '${audience}', '${relationship}')`);
    await assert.rejects(db.exec(`INSERT INTO public.comm_dispatch_audience_members VALUES ('${tenant}', '${otherSchool}', '${audience}', '${otherRelationship}')`), /foreign key constraint/);
    await assert.rejects(db.exec(`UPDATE public.comm_dispatch_audiences SET purpose = 'payer_notices' WHERE id = '${audience}'`), /immutable/);
    await assert.rejects(db.exec(`DELETE FROM public.comm_dispatch_audience_members WHERE audience_id = '${audience}'`), /immutable/);
    const rls = await db.query(`SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('comm_dispatch_audiences', 'comm_dispatch_audience_members') ORDER BY relname`);
    assert.deepEqual(rls.rows, [
      { relname: 'comm_dispatch_audience_members', relrowsecurity: true },
      { relname: 'comm_dispatch_audiences', relrowsecurity: true },
    ]);
    await db.exec('GRANT SELECT ON public.comm_dispatch_audiences, public.comm_dispatch_audience_members TO authenticated; SET ROLE authenticated;');
    assert.deepEqual((await db.query('SELECT * FROM public.comm_dispatch_audiences')).rows, []);
    assert.deepEqual((await db.query('SELECT * FROM public.comm_dispatch_audience_members')).rows, []);
  } finally { await db.close(); }
});
