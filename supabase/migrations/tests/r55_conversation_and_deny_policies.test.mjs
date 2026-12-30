import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// R55 replay proofs, executed by non-bypass roles (never pattern-matched):
//  - 20261018040000 / 20261018040100 explicit deny policies
//  - conversations_insert_auth (20261018040200) and its supersession by
//    20261026160900 (TO authenticated, created_by bound, transactional)
const here = dirname(fileURLToPath(import.meta.url));
const mig = (name) => join(here, '..', name);
const DENY_FILES = [
  '20261018040000_onboarding_state_explicit_deny_policy.sql',
  '20261018040100_baseline_tables_explicit_deny_policies.sql',
];
const BOUND_CONV = '20261018040200_conversation_insert_policies_bind_caller_tenant.sql';
const SUPERSEDE = '20261026160900_conversation_insert_policies_authenticated_only.sql';

const TENANT_A = '10000000-0000-4000-8000-00000000000a';
const TENANT_B = '10000000-0000-4000-8000-00000000000b';
const ALICE = '30000000-0000-4000-8000-00000000000a';
const BOB = '30000000-0000-4000-8000-00000000000b';
const CONV_A = '20000000-0000-4000-8000-00000000000a';

const RLS_DENIAL = /row-level security/i;

const roles = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE SCHEMA auth;
  CREATE SCHEMA app_private;
  GRANT USAGE ON SCHEMA auth, app_private, public TO anon, authenticated;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
    $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
  GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated;
`;

async function runAs(db, role, uid, sql) {
  await db.exec(`SET ROLE ${role}; SELECT set_config('test.uid', '${uid}', false);`);
  try {
    return await db.query(sql);
  } finally {
    await db.exec(`RESET ROLE; SELECT set_config('test.uid', '', false);`);
  }
}

test('explicit deny migrations: anon and authenticated can neither read nor write', async () => {
  for (const file of DENY_FILES) {
    const sql = await readFile(mig(file), 'utf8');
    assert.match(sql, /^BEGIN;$/m, `${file} is transactional`);
    assert.match(sql, /^COMMIT;$/m, `${file} commits`);
    const tables = [...sql.matchAll(/ALTER TABLE public\.(\w+) ENABLE ROW LEVEL SECURITY;/g)].map(
      (m) => m[1]
    );
    assert.ok(tables.length >= 1, `${file} names tables`);
    const db = new PGlite();
    await db.exec(roles);
    for (const t of tables) {
      await db.exec(`
        CREATE TABLE public.${t} (id int PRIMARY KEY);
        INSERT INTO public.${t} VALUES (1);
        GRANT ALL ON public.${t} TO anon, authenticated;
      `);
    }
    await db.exec(sql);
    const { rows: policies } = await db.query(
      `SELECT tablename FROM pg_policies WHERE schemaname = 'public' AND policyname LIKE '%\\_deny\\_direct'`
    );
    assert.deepEqual(policies.map((p) => p.tablename).sort(), [...tables].sort());
    for (const t of tables) {
      for (const [role, uid] of [
        ['anon', ''],
        ['authenticated', ALICE],
      ]) {
        const read = await runAs(db, role, uid, `SELECT * FROM public.${t}`);
        assert.equal(read.rows.length, 0, `${role} reads nothing from ${t}`);
        await assert.rejects(
          runAs(db, role, uid, `INSERT INTO public.${t} VALUES (2)`),
          RLS_DENIAL
        );
        const upd = await runAs(db, role, uid, `UPDATE public.${t} SET id = 3 RETURNING id`);
        assert.equal(upd.rows.length, 0, `${role} updates nothing in ${t}`);
      }
    }
    const owner = await db.query(`SELECT count(*)::int AS n FROM public.${tables[0]}`);
    assert.equal(owner.rows[0].n, 1, 'owner/service path is unaffected');
    await db.close();
  }
});

const convSchema = `
  CREATE TABLE public.profiles (user_id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
  INSERT INTO public.profiles VALUES ('${ALICE}', '${TENANT_A}'), ('${BOB}', '${TENANT_B}');
  CREATE TABLE public.conversations (
    id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    tenant_id uuid NOT NULL,
    created_by uuid
  );
  CREATE TABLE public.conversation_participants (
    id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    tenant_id uuid NOT NULL,
    conversation_id uuid NOT NULL,
    user_id uuid NOT NULL,
    role text DEFAULT 'member',
    left_at timestamptz
  );
  ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
  ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
  CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid
    LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS
    $$ SELECT tenant_id FROM public.profiles WHERE user_id = (SELECT auth.uid()) $$;
  CREATE FUNCTION app_private.is_active_conversation_participant(c uuid)
    RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS
    $$ SELECT EXISTS (SELECT 1 FROM public.conversation_participants p
         WHERE p.conversation_id = c AND p.user_id = (SELECT auth.uid()) AND p.left_at IS NULL) $$;
  GRANT EXECUTE ON FUNCTION public.get_user_tenant_id() TO anon, authenticated;
  GRANT EXECUTE ON FUNCTION app_private.is_active_conversation_participant(uuid)
    TO anon, authenticated;
  GRANT INSERT ON public.conversations, public.conversation_participants
    TO anon, authenticated;
`;

async function convDb(files) {
  const db = new PGlite();
  await db.exec(roles);
  await db.exec(convSchema);
  for (const f of files) await db.exec(await readFile(mig(f), 'utf8'));
  return db;
}

const insertConv = (db, role, uid, tenant, createdBy) =>
  runAs(
    db,
    role,
    uid,
    `INSERT INTO public.conversations (tenant_id, created_by)
     VALUES ('${tenant}', ${createdBy ? `'${createdBy}'` : 'NULL'})`
  );

test('conversations_insert_auth (20261018040200) binds the row to the caller tenant', async () => {
  const db = await convDb([BOUND_CONV]);
  await insertConv(db, 'authenticated', ALICE, TENANT_A, ALICE);
  await assert.rejects(insertConv(db, 'authenticated', ALICE, TENANT_B, ALICE), RLS_DENIAL);
  await assert.rejects(insertConv(db, 'authenticated', '', TENANT_A, ALICE), RLS_DENIAL);
  await db.close();
});

test('superseding migration: authenticated-only, tenant and created_by bound', async () => {
  const db = await convDb([BOUND_CONV, SUPERSEDE]);
  await insertConv(db, 'authenticated', ALICE, TENANT_A, ALICE);
  await assert.rejects(insertConv(db, 'authenticated', ALICE, TENANT_B, ALICE), RLS_DENIAL);
  await assert.rejects(insertConv(db, 'authenticated', ALICE, TENANT_A, BOB), RLS_DENIAL);
  await assert.rejects(insertConv(db, 'authenticated', ALICE, TENANT_A, null), RLS_DENIAL);
  await assert.rejects(insertConv(db, 'anon', '', TENANT_A, ALICE), RLS_DENIAL);
  const { rows } = await db.query(
    `SELECT policyname, roles::text AS roles FROM pg_policies
      WHERE policyname IN ('conversations_insert_auth', 'conv_participants_insert')
      ORDER BY policyname`
  );
  assert.deepEqual(rows, [
    { policyname: 'conv_participants_insert', roles: '{authenticated}' },
    { policyname: 'conversations_insert_auth', roles: '{authenticated}' },
  ]);
  await db.close();
});

test('superseding migration keeps the participant predicate and anon cannot insert', async () => {
  const db = await convDb([BOUND_CONV, SUPERSEDE]);
  await db.exec(
    `INSERT INTO public.conversation_participants (tenant_id, conversation_id, user_id)
     VALUES ('${TENANT_A}', '${CONV_A}', '${ALICE}')`
  );
  const add = (role, uid, tenant, user) =>
    runAs(
      db,
      role,
      uid,
      `INSERT INTO public.conversation_participants (tenant_id, conversation_id, user_id)
       VALUES ('${tenant}', '${CONV_A}', '${user}')`
    );
  await assert.rejects(add('authenticated', BOB, TENANT_B, BOB), RLS_DENIAL);
  await add('authenticated', ALICE, TENANT_A, BOB);
  await assert.rejects(add('authenticated', ALICE, TENANT_B, BOB), RLS_DENIAL);
  await assert.rejects(add('anon', '', TENANT_A, BOB), RLS_DENIAL);
  await db.close();
});

test('superseding migration is one transaction', async () => {
  const sql = (await readFile(mig(SUPERSEDE), 'utf8')).replace(/^--.*$/gm, '');
  assert.equal((sql.match(/^BEGIN;$/gm) ?? []).length, 1);
  assert.equal((sql.match(/^COMMIT;$/gm) ?? []).length, 1);
  assert.ok(sql.indexOf('BEGIN;') < sql.indexOf('DROP POLICY'));
  assert.ok(sql.lastIndexOf('CREATE POLICY') < sql.indexOf('COMMIT;'));
  assert.doesNotMatch(sql, /TO public/i);
});

test('participant browser containment survives grants and rejects a retained-policy mutation', async () => {
  const sql = await readFile(
    mig('20261209095800_conversation_participants_deny_browser_writes.sql'),
    'utf8'
  );
  for (const mutant of [false, true]) {
    const db = new PGlite();
    try {
      await db.exec(`
        CREATE ROLE authenticated;
        CREATE ROLE anon;
        CREATE ROLE service_role;
        CREATE TABLE public.conversation_participants (id int PRIMARY KEY);
        ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
        GRANT SELECT, INSERT, UPDATE, DELETE ON public.conversation_participants TO authenticated, anon, service_role;
        CREATE POLICY conv_participants_insert ON public.conversation_participants FOR INSERT TO authenticated WITH CHECK (true);
        CREATE POLICY conv_participants_service_role ON public.conversation_participants FOR ALL TO service_role USING (true) WITH CHECK (true);
        SET ROLE authenticated;
        INSERT INTO public.conversation_participants VALUES (1);
        RESET ROLE;
      `);
      const applied = mutant
        ? sql.replace(
            'DROP POLICY IF EXISTS conv_participants_insert ON public.conversation_participants;',
            ''
          )
        : sql;
      await db.exec(applied);
      await db.exec(applied);
      const prove = async () => {
        for (const role of ['authenticated', 'anon']) {
          await db.exec(`SET ROLE ${role}`);
          try {
            assert.deepEqual(
              (await db.query('SELECT * FROM public.conversation_participants')).rows,
              []
            );
            await assert.rejects(
              db.query('INSERT INTO public.conversation_participants VALUES (2)'),
              { code: '42501' }
            );
            assert.deepEqual(
              (await db.query('UPDATE public.conversation_participants SET id=3 RETURNING id'))
                .rows,
              []
            );
            assert.deepEqual(
              (await db.query('DELETE FROM public.conversation_participants RETURNING id')).rows,
              []
            );
          } finally {
            await db.exec('RESET ROLE');
          }
        }
      };
      if (mutant) {
        await db.exec('BEGIN');
        await assert.rejects(prove(), { code: 'ERR_ASSERTION' });
        await db.exec('ROLLBACK');
      } else await prove();
      await db.exec('SET ROLE service_role');
      assert.deepEqual((await db.query('SELECT * FROM public.conversation_participants')).rows, [
        { id: 1 },
      ]);
      await db.exec('INSERT INTO public.conversation_participants VALUES (4)');
    } finally {
      await db.close();
    }
  }
});
