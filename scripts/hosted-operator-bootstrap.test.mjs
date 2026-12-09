import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { runHostedBootstrap } from '../backend/scripts/bootstrap-hosted-operator.mjs';

const SUBJECT = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const SECRET = 'test-only-bootstrap-confirmation-32-characters';
const OWNER_OPERATIONS = [
  'control-plane:release-authority.admit-artifact',
  'control-plane:release-authority.admit-profile',
  'control-plane:release-authority.transition',
  'control-plane:release-authority.recover',
  'control-plane:release-authority.lookup',
];
const ENV = {
  NODE_ENV: 'production',
  HOSTED_DATABASE: 'postgresql://fixture@hosted.example.test/postgres',
  BRIGHTPATH_BOOTSTRAP_DATABASE_HOST: 'hosted.example.test',
  BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET: SECRET,
  OWNER_CONFIRMATION: SECRET,
};
const ARGS = [
  '--provider-subject',
  SUBJECT,
  '--database-url-env',
  'HOSTED_DATABASE',
  '--secret-env',
  'OWNER_CONFIRMATION',
  '--reason',
  'first operator fixture',
];

async function fixture() {
  const db = new PGlite();
  await db.exec(`
    CREATE SCHEMA auth;
    CREATE FUNCTION pg_advisory_xact_lock(bigint) RETURNS void LANGUAGE sql AS 'SELECT';
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text, role text,
      email_confirmed_at timestamptz, banned_until timestamptz, deleted_at timestamptz,
      is_anonymous boolean NOT NULL DEFAULT false);
    CREATE TABLE profiles (id uuid PRIMARY KEY REFERENCES auth.users(id), tenant_id uuid,
      school_id uuid, organization_id uuid, status text, archived_at timestamptz,
      email text, email_verified boolean, onboarding_complete boolean, must_change_password boolean);
    CREATE TABLE user_roles (user_id uuid);
    CREATE TABLE access_grants (id uuid PRIMARY KEY, tenant_id uuid, scope_kind text,
      organization_id uuid, principal_id uuid, role text, operations text[], purposes text[],
      forbidden_purposes text[], delegable boolean, mfa_condition text, effective_from timestamptz,
      effective_to timestamptz, status text, version integer, parent_grant_id uuid,
      granted_by uuid, intent_id uuid, request_digest varchar(64), grant_key varchar(64),
      CHECK (scope_kind = 'PLATFORM' AND tenant_id IS NULL AND organization_id IS NULL
        AND role IN ('platform_operator', 'platform_release_owner')));
    CREATE TABLE control_plane_audit_facts (id uuid DEFAULT gen_random_uuid(), action text,
      resource_type text, resource_id uuid, outcome_code text, actor_id uuid, details jsonb);
  `);
  await db.query(
    `INSERT INTO auth.users (id,email,role,email_confirmed_at)
    VALUES ($1,'operator@fixture.example','authenticated',now())`,
    [SUBJECT]
  );
  const out = [],
    err = [],
    statements = [];
  let connections = 0;
  const run = (argv = ARGS, env = ENV) =>
    runHostedBootstrap(argv, {
      env,
      connect: async () => {
        connections++;
        return {
          query: async (sql, values) => {
            statements.push(sql);
            return db.query(sql, values);
          },
          close: async () => {},
        };
      },
      platformOperations: () => ['BP-TENANT-PROVISION-001', 'BP-GRANT-ISSUE-001'],
      releaseOwnerOperations: () => OWNER_OPERATIONS,
      out: (line) => out.push(line),
      err: (line) => err.push(line),
    });
  return { db, run, out, err, statements, connections: () => connections };
}

async function withFixture(fn) {
  const f = await fixture();
  try {
    await fn(f);
  } finally {
    await f.db.close();
  }
}

test('hosted bootstrap creates the unscoped provider-bound profile, exact operator grant and audit atomically', () =>
  withFixture(async (f) => {
    assert.equal(await f.run(), 0);
    const { rows: profiles } = await f.db.query('SELECT * FROM profiles');
    assert.equal(profiles.length, 1);
    assert.deepEqual(
      [profiles[0].id, profiles[0].tenant_id, profiles[0].school_id, profiles[0].organization_id],
      [SUBJECT, null, null, null]
    );
    const { rows: grants } = await f.db.query(
      "SELECT * FROM access_grants WHERE role='platform_operator'"
    );
    assert.equal(grants.length, 1);
    assert.equal(grants[0].role, 'platform_operator');
    assert.equal(grants[0].mfa_condition, 'REQUIRED');
    assert.equal(grants[0].delegable, false);
    assert.deepEqual(grants[0].operations, ['BP-TENANT-PROVISION-001', 'BP-GRANT-ISSUE-001']);
    const { rows: audit } = await f.db.query(
      "SELECT * FROM control_plane_audit_facts WHERE action='access.platform_grant.bootstrapped'"
    );
    assert.equal(audit.length, 1);
    assert.equal(audit[0].resource_id, grants[0].id);
    assert.equal(audit[0].action, 'access.platform_grant.bootstrapped');
    assert.equal(audit[0].details.channel, 'hosted_bootstrap_cli');
    assert.equal(JSON.stringify(audit).includes(SECRET), false);
    const { rows: owners } = await f.db.query(
      "SELECT * FROM access_grants WHERE role='platform_release_owner'"
    );
    assert.equal(owners.length, 1);
    assert.equal(owners[0].principal_id, SUBJECT);
    assert.equal(owners[0].tenant_id, null);
    assert.equal(owners[0].organization_id, null);
    assert.equal(owners[0].scope_kind, 'PLATFORM');
    assert.equal(owners[0].delegable, false);
    assert.equal(owners[0].mfa_condition, 'REQUIRED');
    assert.equal(owners[0].parent_grant_id, null);
    assert.deepEqual(owners[0].effective_from, grants[0].effective_from);
    assert.deepEqual(owners[0].operations, OWNER_OPERATIONS);
    const { rows: ownerAudit } = await f.db.query(
      "SELECT * FROM control_plane_audit_facts WHERE action='access.release_owner_grant.bootstrapped'"
    );
    assert.equal(ownerAudit.length, 1);
    assert.equal(ownerAudit[0].resource_id, owners[0].id);
    assert.equal(ownerAudit[0].actor_id, null);
    assert.equal(ownerAudit[0].details.channel, 'hosted_bootstrap_cli');
    assert.equal(JSON.stringify(ownerAudit).includes(SECRET), false);
    assert.equal(f.statements[0], 'BEGIN ISOLATION LEVEL READ COMMITTED');
    assert.ok(
      f.statements.findIndex((s) => s.includes('pg_advisory_xact_lock')) <
        f.statements.findIndex((s) => s.includes('EXISTS'))
    );
  }));

test('a second run refuses even if the first operator is disabled, revoked, or its grant removed', () =>
  withFixture(async (f) => {
    assert.equal(await f.run(), 0);
    assert.equal(await f.run(), 1);
    await f.db.exec(
      "UPDATE profiles SET status='disabled'; UPDATE access_grants SET status='REVOKED'"
    );
    assert.equal(await f.run(), 1);
    await f.db.exec("UPDATE profiles SET status='active'");
    await f.db.exec('DELETE FROM access_grants');
    assert.equal(await f.run(), 1);
    assert.deepEqual(f.err, [
      'HOSTED_BOOTSTRAP_REFUSED',
      'HOSTED_BOOTSTRAP_REFUSED',
      'HOSTED_BOOTSTRAP_REFUSED',
    ]);
    assert.equal((await f.db.query('SELECT * FROM control_plane_audit_facts')).rows.length, 2);
  }));

test('wrong, missing and self-referencing secret names all refuse generically before connecting', () =>
  withFixture(async (f) => {
    assert.equal(await f.run(ARGS, { ...ENV, OWNER_CONFIRMATION: 'wrong' }), 1);
    assert.equal(await f.run(ARGS, { ...ENV, BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET: undefined }), 1);
    const args = ARGS.map((v) =>
      v === 'OWNER_CONFIRMATION' ? 'BRIGHTPATH_HOSTED_BOOTSTRAP_SECRET' : v
    );
    assert.equal(await f.run(args), 1);
    assert.equal(f.connections(), 0);
    assert.deepEqual(new Set(f.err), new Set(['HOSTED_BOOTSTRAP_REFUSED']));
  }));

test('any existing operator closes bootstrap, independently of liveness', () =>
  withFixture(async (f) => {
    await f.db.query(
      `INSERT INTO access_grants (id,scope_kind,principal_id,role,status)
    VALUES (gen_random_uuid(),'PLATFORM',$1,'platform_operator','REVOKED')`,
      [OTHER]
    );
    assert.equal(await f.run(), 1);
    assert.deepEqual(f.err, ['HOSTED_BOOTSTRAP_REFUSED']);
    assert.equal((await f.db.query('SELECT * FROM profiles')).rows.length, 0);
  }));

test('role/scope/operations injection, nonproduction and wrong-host targets refuse before connecting', () =>
  withFixture(async (f) => {
    for (const extra of [
      ['--role', 'school_administrator'],
      ['--tenant-id', OTHER],
      ['--operations', '*'],
    ]) {
      assert.equal(await f.run([...ARGS, ...extra]), 1);
    }
    assert.equal(await f.run(ARGS, { ...ENV, NODE_ENV: 'development' }), 1);
    assert.equal(
      await f.run(ARGS, { ...ENV, BRIGHTPATH_BOOTSTRAP_DATABASE_HOST: 'other.example.test' }),
      1
    );
    assert.equal(f.connections(), 0);
  }));

test('a tenant-bound principal and an unconfirmed or absent provider subject refuse without any write', () =>
  withFixture(async (f) => {
    await f.db.query("INSERT INTO profiles (id,tenant_id,status) VALUES ($1,$2,'active')", [
      SUBJECT,
      OTHER,
    ]);
    assert.equal(await f.run(), 1);
    await f.db.exec('DELETE FROM profiles; UPDATE auth.users SET email_confirmed_at=NULL');
    assert.equal(await f.run(), 1);
    await f.db.exec('DELETE FROM auth.users');
    assert.equal(await f.run(), 1);
    assert.equal((await f.db.query('SELECT * FROM access_grants')).rows.length, 0);
    assert.deepEqual(new Set(f.err), new Set(['HOSTED_BOOTSTRAP_REFUSED']));
  }));

test('an audit failure rolls the profile and grant back and exposes no database error', () =>
  withFixture(async (f) => {
    await f.db.exec(`ALTER TABLE control_plane_audit_facts ADD CHECK (false)`);
    assert.equal(await f.run(), 1);
    assert.deepEqual(f.err, ['HOSTED_BOOTSTRAP_REFUSED']);
    assert.equal((await f.db.query('SELECT * FROM profiles')).rows.length, 0);
    assert.equal((await f.db.query('SELECT * FROM access_grants')).rows.length, 0);
  }));

test('release-owner grant failure rolls the operator, profile and audit back', () =>
  withFixture(async (f) => {
    await f.db.exec("ALTER TABLE access_grants ADD CHECK (role <> 'platform_release_owner')");
    assert.equal(await f.run(), 1);
    assert.deepEqual(f.err, ['HOSTED_BOOTSTRAP_REFUSED']);
    assert.equal((await f.db.query('SELECT * FROM profiles')).rows.length, 0);
    assert.equal((await f.db.query('SELECT * FROM access_grants')).rows.length, 0);
    assert.equal((await f.db.query('SELECT * FROM control_plane_audit_facts')).rows.length, 0);
  }));

test('release-owner audit failure rolls both grants and profile back', () =>
  withFixture(async (f) => {
    await f.db.exec(
      "ALTER TABLE control_plane_audit_facts ADD CHECK (action <> 'access.release_owner_grant.bootstrapped')"
    );
    assert.equal(await f.run(), 1);
    assert.deepEqual(f.err, ['HOSTED_BOOTSTRAP_REFUSED']);
    assert.equal((await f.db.query('SELECT * FROM profiles')).rows.length, 0);
    assert.equal((await f.db.query('SELECT * FROM access_grants')).rows.length, 0);
    assert.equal((await f.db.query('SELECT * FROM control_plane_audit_facts')).rows.length, 0);
  }));
