import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// R-C replay proof for 20261019220000_conv_participants_insert_bind_conversation.
// The policy is executed (not pattern-matched) by a non-bypass role.
const here = dirname(fileURLToPath(import.meta.url));
const migrationPath =
  process.env.CONV_PARTICIPANTS_MIGRATION ??
  join(here, '..', '20261019220000_conv_participants_insert_bind_conversation.sql');

const TENANT_A = '10000000-0000-4000-8000-00000000000a';
const TENANT_B = '10000000-0000-4000-8000-00000000000b';
const CONV_A = '20000000-0000-4000-8000-00000000000a';
const CONV_B = '20000000-0000-4000-8000-00000000000b';
const ALICE = '30000000-0000-4000-8000-00000000000a';
const BOB = '30000000-0000-4000-8000-00000000000b';
const CAROL = '30000000-0000-4000-8000-00000000000c';

// Minimal stand-ins: the table shape is the baseline's, auth.uid() reads a
// session setting, get_user_tenant_id() maps the caller to a tenant, and
// is_active_conversation_participant is the body from
// 20260822132000_enforce_postgrest_privilege_boundaries.
const schema = `
  CREATE ROLE authenticated NOLOGIN;
  CREATE SCHEMA auth;
  CREATE SCHEMA app_private;
  GRANT USAGE ON SCHEMA auth, app_private, public TO authenticated;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
    $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
  GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;

  CREATE TABLE public.profiles (user_id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
  CREATE TABLE public.conversation_participants (
    id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    tenant_id uuid NOT NULL,
    conversation_id uuid NOT NULL,
    user_id uuid NOT NULL,
    role text DEFAULT 'member',
    left_at timestamptz
  );
  ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;

  CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid
    LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS
    $$ SELECT tenant_id FROM public.profiles WHERE user_id = (SELECT auth.uid()) $$;

  CREATE FUNCTION app_private.is_active_conversation_participant(
    target_conversation_id uuid
  ) RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $$
    SELECT EXISTS (
      SELECT 1 FROM public.conversation_participants participant
      WHERE participant.conversation_id = target_conversation_id
        AND participant.user_id = (SELECT auth.uid())
        AND participant.left_at IS NULL
    )
  $$;
  GRANT EXECUTE ON FUNCTION app_private.is_active_conversation_participant(uuid)
    TO authenticated;

  REVOKE EXECUTE ON FUNCTION public.get_user_tenant_id() FROM PUBLIC;

  INSERT INTO public.profiles VALUES
    ('${ALICE}', '${TENANT_A}'), ('${BOB}', '${TENANT_B}'), ('${CAROL}', '${TENANT_A}');
  INSERT INTO public.conversation_participants (tenant_id, conversation_id, user_id, left_at)
  VALUES
    ('${TENANT_A}', '${CONV_A}', '${ALICE}', NULL),
    ('${TENANT_B}', '${CONV_B}', '${BOB}', NULL),
    ('${TENANT_A}', '${CONV_A}', '${CAROL}', now());
`;

// Production state: 20260822132000 restores no INSERT grant and 20260504200000
// revokes EXECUTE on get_user_tenant_id() from authenticated. The policy
// behaviour is isolated by granting both in the test; the production state is
// asserted separately below.
const grants = `
  GRANT INSERT ON public.conversation_participants TO authenticated;
  GRANT EXECUTE ON FUNCTION public.get_user_tenant_id() TO authenticated;
`;

async function setup({ withGrants }) {
  const db = new PGlite();
  await db.exec(schema);
  await db.exec(await readFile(migrationPath, 'utf8'));
  if (withGrants) await db.exec(grants);
  return db;
}

async function insertAs(db, uid, tenant, conversation, user) {
  await db.exec(`SET ROLE authenticated; SELECT set_config('test.uid', '${uid}', false);`);
  try {
    await db.exec(`
      INSERT INTO public.conversation_participants (tenant_id, conversation_id, user_id)
      VALUES ('${tenant}', '${conversation}', '${user}');
    `);
  } finally {
    await db.exec(`RESET ROLE; SELECT set_config('test.uid', '', false);`);
  }
}

const RLS_DENIAL = /row-level security/i;

test('an active participant may add a member to their own conversation and tenant', async () => {
  const db = await setup({ withGrants: true });
  await insertAs(db, ALICE, TENANT_A, CONV_A, BOB);
  const { rows } = await db.query(
    `SELECT count(*)::int AS n FROM public.conversation_participants
      WHERE conversation_id = $1 AND user_id = $2`,
    [CONV_A, BOB],
  );
  assert.equal(rows[0].n, 1);
  await db.close();
});

test('a signed-in caller who is not a participant cannot insert into another tenant conversation', async () => {
  const db = await setup({ withGrants: true });
  await assert.rejects(insertAs(db, ALICE, TENANT_A, CONV_B, ALICE), RLS_DENIAL);
  await assert.rejects(insertAs(db, ALICE, TENANT_B, CONV_B, ALICE), RLS_DENIAL);
  await db.close();
});

test('a participant cannot write a row stamped with another tenant', async () => {
  const db = await setup({ withGrants: true });
  await assert.rejects(insertAs(db, ALICE, TENANT_B, CONV_A, BOB), RLS_DENIAL);
  await db.close();
});

test('a participant who left the conversation cannot add members', async () => {
  const db = await setup({ withGrants: true });
  await assert.rejects(insertAs(db, CAROL, TENANT_A, CONV_A, BOB), RLS_DENIAL);
  await db.close();
});

test('an unauthenticated session cannot insert', async () => {
  const db = await setup({ withGrants: true });
  await assert.rejects(insertAs(db, '', TENANT_A, CONV_A, BOB), RLS_DENIAL);
  await db.close();
});

test('with the production grants the browser role is stopped before the policy runs', async () => {
  const db = await setup({ withGrants: false });
  await assert.rejects(
    insertAs(db, ALICE, TENANT_A, CONV_A, BOB),
    /permission denied for table conversation_participants/i,
  );
  await db.exec(`GRANT INSERT ON public.conversation_participants TO authenticated;`);
  await assert.rejects(
    insertAs(db, ALICE, TENANT_A, CONV_A, BOB),
    /permission denied for function get_user_tenant_id/i,
  );
  await db.close();
});
