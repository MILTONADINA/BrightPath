import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARGS, FACTOR, OTHER, SUBJECT, assertEmpty, withFixture } from './lib/hosted-operator-fixture.mjs';

const SECOND = '44444444-4444-4444-8444-444444444444';

test('P7 success: two grants, one ACTIVE bootstrap binding, three audit facts, one transaction', () =>
  withFixture(async (f) => {
    assert.equal(await f.run(), 0);
    const { rows } = await f.db.query('SELECT * FROM mfa_factor_bindings');
    assert.equal(rows.length, 1);
    const b = rows[0];
    assert.equal(b.user_id, SUBJECT);
    assert.equal(b.provider_factor_id, FACTOR);
    assert.equal(b.status, 'ACTIVE');
    assert.equal(b.provenance, 'BOOTSTRAP');
    for (const col of ['enrolment_session_id', 'enrolment_generation', 'enrolment_handle_digest',
      'enrolment_tenant_id', 'enrol_intent_id', 'pending_expires_at', 'replaces_binding_id', 'last_verified_step']) {
      assert.equal(b[col], null, col);
    }
    assert.ok(b.activated_at);
    assert.equal((await f.db.query('SELECT * FROM access_grants')).rows.length, 2);
    // INV-AUTHZ-172: the tenant-less, live users mirror the request snapshot reads.
    const users = (await f.db.query('SELECT id, email, first_name, last_name, status, tenant_id, deleted_at FROM public.users')).rows;
    assert.deepEqual(users, [{ id: SUBJECT, email: 'operator@fixture.example', first_name: '', last_name: '',
      status: 'active', tenant_id: null, deleted_at: null }]);
    const audit = (await f.db.query('SELECT * FROM control_plane_audit_facts')).rows;
    assert.equal(audit.length, 3);
    const fact = audit.find((a) => a.action === 'access.mfa_factor_binding.bootstrapped');
    assert.equal(fact.resource_id, b.id);
    assert.equal(fact.actor_id, null);
    assert.deepEqual(Object.keys(fact.details).sort(), ['channel', 'reason_digest']);
    assert.equal(f.statements.filter((s) => s.startsWith('BEGIN')).length, 1);
    assert.equal(f.statements.filter((s) => s === 'COMMIT').length, 1);
    assert.equal(f.statements.filter((s) => s === 'ROLLBACK').length, 0);
    assert.match(f.out[0], /^HOSTED_BOOTSTRAP_GRANTED grant_id=/);
    assert.equal(f.out[1], `HOSTED_BOOTSTRAP_FACTOR_BOUND binding_id=${b.id}`);
  }));

const refusals = [
  ['no provider factor', 'DELETE FROM auth.mfa_factors'],
  ['unverified provider factor', "UPDATE auth.mfa_factors SET status='unverified'"],
  ['non-TOTP provider factor', "UPDATE auth.mfa_factors SET factor_type='phone'"],
  ['another user owns the factor', `UPDATE auth.mfa_factors SET user_id='${OTHER}'`],
  ['ambiguous verified TOTP factors', `INSERT INTO auth.mfa_factors (id,user_id,factor_type,status)
    VALUES ('${SECOND}','${SUBJECT}','totp','verified')`],
  ['named id does not match verified factor', `UPDATE auth.mfa_factors SET id='${SECOND}'`],
];
for (const [name, sql] of refusals) {
  test(`P7 refusal: ${name} writes ZERO rows`, () => withFixture(async (f) => {
    await f.db.exec(sql);
    assert.equal(await f.run(), 1);
    assert.deepEqual(f.err, ['HOSTED_BOOTSTRAP_REFUSED']);
    assert.deepEqual(f.out, []);
    await assertEmpty(f);
  }));
}

test('P7 refusal: missing or malformed named factor refuses before connecting', () => withFixture(async (f) => {
  for (const args of [ARGS.filter((v) => v !== '--provider-factor-id' && v !== FACTOR),
    ARGS.map((v) => v === FACTOR ? 'not-a-factor-uuid' : v)]) {
    assert.equal(await f.run(args), 1);
  }
  assert.equal(f.connections(), 0);
  await assertEmpty(f);
}));

for (const [name, predicate] of [
  ['binding insert', (s) => s.includes('INSERT INTO public.mfa_factor_bindings')],
  ['binding audit', (s) => s.includes("VALUES ('access.mfa_factor_binding.bootstrapped'")],
  ['binding readback', (s) => s.includes('SELECT id FROM public.mfa_factor_bindings WHERE id =')],
]) {
  test(`P7 refusal: ${name} failure rolls back grants, profile, binding and audits`, () => withFixture(async (f) => {
    f.failWhen(predicate);
    assert.equal(await f.run(), 1);
    assert.deepEqual(f.err, ['HOSTED_BOOTSTRAP_REFUSED']);
    await assertEmpty(f);
  }));
}

test('P7 repeat refuses unchanged and cannot bind a different factor or principal', () => withFixture(async (f) => {
  assert.equal(await f.run(), 0);
  const before = (await f.db.query('SELECT row_to_json(b) AS row FROM mfa_factor_bindings b')).rows;
  for (const args of [ARGS, ARGS.map((v) => v === SUBJECT ? OTHER : v),
    ARGS.map((v) => v === FACTOR ? SECOND : v)]) {
    assert.equal(await f.run(args), 1);
  }
  assert.deepEqual((await f.db.query('SELECT row_to_json(b) AS row FROM mfa_factor_bindings b')).rows, before);
  assert.equal((await f.db.query('SELECT * FROM access_grants')).rows.length, 2);
  assert.equal((await f.db.query('SELECT * FROM control_plane_audit_facts')).rows.length, 3);
}));

test('P7 concurrent CLI calls on serialized PGlite yield exactly one set', () => withFixture(async (f) => {
  assert.deepEqual((await Promise.all([f.run(), f.run()])).sort(), [0, 1]);
  assert.equal((await f.db.query('SELECT * FROM access_grants')).rows.length, 2);
  assert.equal((await f.db.query('SELECT * FROM mfa_factor_bindings')).rows.length, 1);
  assert.equal((await f.db.query('SELECT * FROM control_plane_audit_facts')).rows.length, 3);
}));

test('P7 schema preserves browser custody and refuses fabricated bootstrap enrolment', () => withFixture(async (f) => {
  await assert.rejects(f.db.query(`INSERT INTO mfa_factor_bindings
    (user_id,provider_factor_id,status,activated_at) VALUES ($1,'browser','ACTIVE',now())`, [SUBJECT]),
    /mfa_factor_bindings_provenance_shape/);
  await assert.rejects(f.db.query(`INSERT INTO mfa_factor_bindings
    (user_id,provider_factor_id,status,provenance,activated_at,enrolment_session_id)
    VALUES ($1,'bootstrap','ACTIVE','BOOTSTRAP',now(),$2)`, [SUBJECT, OTHER]),
    /mfa_factor_bindings_provenance_shape/);
  await assertEmpty(f);
}));

const mirrors = [
  ['a tenant-bound users mirror', `WITH t AS (INSERT INTO public.tenants (name,type,slug,country_code)
      VALUES ('Fixture school','school','fixture-school','KE') RETURNING id)
    INSERT INTO public.users (id,email,first_name,last_name,status,tenant_id)
    SELECT '${SUBJECT}','operator@fixture.example','','','active',t.id FROM t`],
  ['a suspended users mirror', `INSERT INTO public.users (id,email,first_name,last_name,status)
    VALUES ('${SUBJECT}','operator@fixture.example','','','suspended')`],
  ['a deleted users mirror', `INSERT INTO public.users (id,email,first_name,last_name,status,deleted_at)
    VALUES ('${SUBJECT}','operator@fixture.example','','','active',now())`],
  ['the e-mail held by another identity', `INSERT INTO public.users (id,email,first_name,last_name,status)
    VALUES ('${OTHER}','operator@fixture.example','','','active')`],
];
for (const [name, sql] of mirrors) {
  test(`INV-AUTHZ-172 refusal: ${name} refuses and writes nothing else`, () => withFixture(async (f) => {
    await f.db.query(sql);
    assert.notEqual(await f.run(), 0);
    assert.equal((await f.db.query('SELECT * FROM public.users')).rows.length, 1);
    for (const table of ['profiles', 'access_grants', 'mfa_factor_bindings', 'control_plane_audit_facts']) {
      assert.equal((await f.db.query(`SELECT * FROM public.${table}`)).rows.length, 0, table);
    }
  }));
}

test('INV-AUTHZ-172: an existing tenant-less live mirror is reused untouched', () => withFixture(async (f) => {
  await f.db.query(`INSERT INTO public.users (id,email,first_name,last_name,status)
    VALUES ('${SUBJECT}','kept@fixture.example','Kept','Name','active')`);
  assert.equal(await f.run(), 0);
  const users = (await f.db.query('SELECT id, email, first_name, last_name FROM public.users')).rows;
  assert.deepEqual(users, [{ id: SUBJECT, email: 'kept@fixture.example', first_name: 'Kept', last_name: 'Name' }]);
}));
