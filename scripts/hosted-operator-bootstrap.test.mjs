import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SUBJECT, OTHER, SECRET, OWNER_OPERATIONS, ENV, ARGS, withFixture } from './lib/hosted-operator-fixture.mjs';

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
    assert.equal((await f.db.query('SELECT * FROM control_plane_audit_facts')).rows.length, 3);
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
    await f.db.query('UPDATE auth.mfa_factors SET user_id=$1', [OTHER]);
    assert.equal(await f.run(ARGS.map((v) => v === SUBJECT ? OTHER : v)), 0);
    await f.db.exec("UPDATE access_grants SET status='REVOKED'");
    assert.equal(await f.run(), 1);
    assert.deepEqual(f.err, ['HOSTED_BOOTSTRAP_REFUSED']);
    assert.equal((await f.db.query('SELECT * FROM profiles WHERE id=$1', [SUBJECT])).rows.length, 0);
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
    await f.db.query("INSERT INTO tenants (id,name,slug,type,country_code) VALUES ($1,'Fixture','fixture','school','KE')", [OTHER]);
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
    f.failWhen((sql) => sql.includes('INSERT INTO public.control_plane_audit_facts'));
    assert.equal(await f.run(), 1);
    assert.deepEqual(f.err, ['HOSTED_BOOTSTRAP_REFUSED']);
    assert.equal((await f.db.query('SELECT * FROM profiles')).rows.length, 0);
    assert.equal((await f.db.query('SELECT * FROM access_grants')).rows.length, 0);
  }));

test('release-owner grant failure rolls the operator, profile and audit back', () =>
  withFixture(async (f) => {
    f.failWhen((sql) => sql.includes("'platform_release_owner', $3"));
    assert.equal(await f.run(), 1);
    assert.deepEqual(f.err, ['HOSTED_BOOTSTRAP_REFUSED']);
    assert.equal((await f.db.query('SELECT * FROM profiles')).rows.length, 0);
    assert.equal((await f.db.query('SELECT * FROM access_grants')).rows.length, 0);
    assert.equal((await f.db.query('SELECT * FROM control_plane_audit_facts')).rows.length, 0);
  }));

test('release-owner audit failure rolls both grants and profile back', () =>
  withFixture(async (f) => {
    f.failWhen((sql) => sql.includes("VALUES ('access.release_owner_grant.bootstrapped'"));
    assert.equal(await f.run(), 1);
    assert.deepEqual(f.err, ['HOSTED_BOOTSTRAP_REFUSED']);
    assert.equal((await f.db.query('SELECT * FROM profiles')).rows.length, 0);
    assert.equal((await f.db.query('SELECT * FROM access_grants')).rows.length, 0);
    assert.equal((await f.db.query('SELECT * FROM control_plane_audit_facts')).rows.length, 0);
  }));
