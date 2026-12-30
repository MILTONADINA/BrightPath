import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const migration = new URL('../20261209100100_comm_dispatch_messages.sql', import.meta.url);
const tenant = '11111111-1111-4111-8111-111111111111';
const school = '22222222-2222-4222-8222-222222222222';
const otherSchool = '22222222-2222-4222-8222-222222222223';
const sender = '33333333-3333-4333-8333-333333333333';
const message = '44444444-4444-4444-8444-444444444444';
const operation = '55555555-5555-4555-8555-555555555555';
const relationship = '66666666-6666-4666-8666-666666666666';
const intent = '77777777-7777-4777-8777-777777777777';

test('FR-023 migration isolates dispatch rows, enables RLS and binds outbox to the same school/message', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE public.tenants (id uuid PRIMARY KEY);
      CREATE TABLE public.organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, UNIQUE(id, tenant_id));
      CREATE TABLE public.comm_recipient_relationships (id uuid PRIMARY KEY);
      CREATE TABLE public.comm_outbox (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, organization_id uuid NOT NULL, message_id uuid);
      INSERT INTO public.tenants VALUES ('${tenant}');
      INSERT INTO public.organizations VALUES ('${school}', '${tenant}'), ('${otherSchool}', '${tenant}');
      INSERT INTO public.comm_recipient_relationships VALUES ('${relationship}');
    `);
    await db.exec(await readFile(migration, 'utf8'));
    const rls = await db.query(
      `SELECT relname, relrowsecurity FROM pg_class WHERE relname IN ('comm_messages', 'comm_recipient_operations') ORDER BY relname`
    );
    assert.deepEqual(rls.rows, [
      { relname: 'comm_messages', relrowsecurity: true },
      { relname: 'comm_recipient_operations', relrowsecurity: true },
    ]);
    await db.exec(`
      INSERT INTO public.comm_messages (id, tenant_id, organization_id, sender_principal_id, purpose, body_sanitized, intent_id, request_digest)
      VALUES ('${message}', '${tenant}', '${school}', '${sender}', 'guardian_messaging', 'Meeting tomorrow', '${intent}', '${'a'.repeat(64)}');
      INSERT INTO public.comm_recipient_operations (id, tenant_id, organization_id, message_id, recipient_principal_id, recipient_relationship_id, channel)
      VALUES ('${operation}', '${tenant}', '${school}', '${message}', '${sender}', '${relationship}', 'sms');
      INSERT INTO public.comm_outbox (tenant_id, organization_id, message_id, recipient_operation_id)
      VALUES ('${tenant}', '${school}', '${message}', '${operation}');
    `);
    await assert.rejects(
      db.exec(
        `INSERT INTO public.comm_outbox (tenant_id, organization_id, message_id, recipient_operation_id) VALUES ('${tenant}', '${otherSchool}', '${message}', '${operation}')`
      ),
      /foreign key constraint/
    );
    await assert.rejects(
      db.exec(
        `INSERT INTO public.comm_outbox (tenant_id, organization_id, recipient_operation_id) VALUES ('${tenant}', '${school}', '${operation}')`
      ),
      /check constraint/
    );
    await assert.rejects(
      db.exec(
        `INSERT INTO public.comm_messages (tenant_id, organization_id, sender_principal_id, purpose, body_sanitized, intent_id, request_digest) SELECT tenant_id, organization_id, sender_principal_id, purpose, body_sanitized, intent_id, request_digest FROM public.comm_messages`
      ),
      /unique constraint/
    );
    await db.exec(
      'GRANT SELECT ON public.comm_messages, public.comm_recipient_operations TO authenticated; SET ROLE authenticated;'
    );
    assert.deepEqual((await db.query('SELECT * FROM public.comm_messages')).rows, []);
    assert.deepEqual((await db.query('SELECT * FROM public.comm_recipient_operations')).rows, []);
  } finally {
    await db.close();
  }
});
