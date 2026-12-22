// Isolated, in-process whole-chain persistence proof. No environment files,
// sockets, Docker, provider SDK or hosted service is read or contacted.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { replayChain, expectedColumns, actualColumns, compare } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const root = resolve(import.meta.dirname, '../..');
process.env.TS_NODE_PROJECT = resolve(root, 'backend/tsconfig.json');
const require = createRequire(resolve(root, 'backend/package.json'));
require('ts-node/register/transpile-only');
const load = (name) => require(resolve(root, 'backend/src', name));
const { SignupStore } = load('auth/self-signup/signup.store.ts');
const { SelfSignupService } = load('auth/self-signup/signup.service.ts');
const { SignupCrypto } = load('auth/self-signup/signup-crypto.helper.ts');
const { SignupAdminProvider } = load('auth/self-signup/signup-provider.helper.ts');
const { SignupSystemMail } = load('auth/self-signup/signup-mail.helper.ts');
const { SignupPracticeMailbox } = load('auth/self-signup/signup-practice-mailbox.helper.ts');
const { SystemEmailCodeCustody } = load('communication/email/system-email/system-email-code-custody.helper.ts');
const { SignupPersonConfirmationResolver } = load('communication/email/system-email/resolvers/signup-person-confirmation.resolver.ts');
const { SIGNUP_PERSON_TEMPLATE_VERSION } = load('communication/email/system-email/resolvers/signup-person-confirmation.template.ts');
const { SystemEmailBoundaryService } = load('communication/email/system-email/system-email-boundary.service.ts');
const { SystemEmailResolverRegistry } = load('communication/email/system-email/system-email-resolver.registry.ts');

const environment = () => ({ NODE_ENV: 'test' });
const origin = 'https://portal.example.test';
const address = '192.0.2.1';
const password = ['Test', 'only', '0001', '!'].join('-');
const crypto = new SignupCrypto(Buffer.alloc(32, 7));
const { db, files, failures } = await replayChain(resolve(root, 'supabase/migrations'));
try {
  assert.deepEqual(failures, []);
  console.log(`PASS whole-chain replay: ${files.length} migrations; 0 failures`);
  const expected = expectedColumns(readFileSync(resolve(root, 'backend/prisma/schema.prisma'), 'utf8'));
  expected.models = expected.models.filter((model) => model.table.startsWith('self_signup_'));
  assert.equal(expected.models.length, 3);
  const drift = compare(expected, await actualColumns(db));
  assert.deepEqual(drift.mismatches, []);
  console.log(`PASS new Prisma models: 3 tables; ${drift.columns} scalar columns; 0 drift`);

  const database = { transaction: (run) => db.transaction((tx) => run({ query: async (statement) => (await tx.query(statement.text, statement.values)).rows })) };
  const store = new SignupStore(database, 'practice-v1');
  const initial = await db.query('SELECT (SELECT count(*) FROM tenants) AS tenants, (SELECT count(*) FROM schools) AS schools, (SELECT count(*) FROM organizations) AS organizations, (SELECT count(*) FROM access_grants) AS grants');
  let lostCreate = false;
  let lostConfirm = false;
  let failedConfirm = false;
  let creates = 0;
  let confirms = 0;
  const transport = async (url, init) => {
    assert.equal(init.redirect, 'error');
    assert.equal(init.credentials, 'omit');
    assert.equal(init.cache, 'no-store');
    assert.ok(url.startsWith(`${origin}/auth/v1/admin/users`));
    let result;
    if (init.method === 'POST') {
      const body = JSON.parse(init.body);
      assert.deepEqual(Object.keys(body).sort(), ['email', 'email_confirm', 'id', 'password']);
      assert.equal(body.email_confirm, false);
      assert.equal(body.password, password);
      const reservation = await db.query('SELECT subject_id FROM self_signup_registrations WHERE email=$1', [body.email]);
      assert.equal(reservation.rows[0].subject_id, body.id);
      creates++;
      result = await db.query("INSERT INTO auth.users(id,email,encrypted_password,raw_user_meta_data,raw_app_meta_data) VALUES($1,$2,'provider-simulator-verifier','{}','{}') RETURNING id,email,email_confirmed_at", [body.id, body.email]);
      if (lostCreate) { lostCreate = false; throw new Error('simulated create response loss'); }
    } else {
      const id = url.split('/').at(-1);
      if (init.method === 'PUT') {
        assert.deepEqual(JSON.parse(init.body), { email_confirm: true });
        confirms++;
        if (failedConfirm) throw new Error('simulated provider unavailability');
        result = await db.query('UPDATE auth.users SET email_confirmed_at=clock_timestamp() WHERE id=$1 RETURNING id,email,email_confirmed_at', [id]);
        if (lostConfirm) { lostConfirm = false; throw new Error('simulated confirmation response loss'); }
      } else result = await db.query('SELECT id,email,email_confirmed_at FROM auth.users WHERE id=$1', [id]);
    }
    return new Response(JSON.stringify(result.rows[0] ?? {}), { status: result.rows.length ? 200 : 404, headers: { 'content-type': 'application/json' } });
  };
  const provider = new SignupAdminProvider(origin, ['test', 'key', '1'].join('-'), transport);
  const custody = new SystemEmailCodeCustody();
  const mailbox = new SignupPracticeMailbox(environment);
  const registry = new SystemEmailResolverRegistry();
  registry.register('SIGNUP_VERIFICATION_CODE', new SignupPersonConfirmationResolver(store, custody, origin, environment));
  // The existing boundary's persistence port is a deliberately bounded fake:
  // new registration writes below all execute the production SQL against PGlite.
  const effects = new Map();
  const boundaryStore = {
    reserve: async (request) => {
      const key = `${request.purpose}:${request.sourceId}:${request.generation}`;
      if (!effects.has(key)) effects.set(key, { id: crypto.id(), state: 'RESERVED', ...request });
      return effects.get(key);
    },
    casToIndeterminate: async (id) => {
      const effect = [...effects.values()].find((value) => value.id === id);
      if (!effect || effect.state !== 'RESERVED') return false;
      effect.state = 'INDETERMINATE'; return true;
    },
    recordProviderReference: async () => undefined,
  };
  const boundary = new SystemEmailBoundaryService(boundaryStore, registry, () => ({
    enabled: true, namespace: 'isolated-practice', providerAccount: 'local-memory', sender: 'identity@brightpath.test', maxPayloadBytes: 4096,
    approvedOrigins: [origin], templateVersions: [SIGNUP_PERSON_TEMPLATE_VERSION],
    issuanceLimits: { windowSeconds: 3600, perPurpose: { PASSWORD_RECOVERY_LINK: 5, ACCOUNT_SETUP_LINK: 5, SIGNUP_RESUME_LINK: 5, SIGNUP_VERIFICATION_CODE: 5, ONBOARDING_VERIFICATION_CODE: 5 } },
    fingerprintKey: Buffer.alloc(32, 3), provider: mailbox, auditDenied: async () => undefined,
  }));
  const mail = new SignupSystemMail({ sendEmail: (options, context) => boundary.send(context, options) }, custody);
  const service = new SelfSignupService({ store, provider, mail, crypto, environment, floorMs: 0 });
  const register = (email) => service.register({ email, password, method: 'email_password' }, address);
  const localCode = (email) => {
    const message = mailbox.take(email);
    assert.ok(message, 'practice message must actually arrive through system-email');
    const code = message.text.match(/code is (\d{6})/u)?.[1];
    assert.ok(code);
    return code;
  };
  const record = async (email) => (await db.query('SELECT * FROM self_signup_registrations WHERE email=$1', [email])).rows[0];
  const makeResendDue = (email) => db.query("UPDATE self_signup_registrations SET issued_at=clock_timestamp()-interval '61 seconds' WHERE email=$1", [email]);

  const firstEmail = 'first@example.test';
  const first = await register(firstEmail);
  const firstCode = localCode(firstEmail);
  assert.deepEqual(Object.keys(first).sort(), ['accepted', 'challenge_id']);
  const firstRow = await record(firstEmail);
  assert.equal(firstRow.state, 'pending');
  assert.equal(firstRow.code_digest, crypto.proof(first.challenge_id, firstCode));
  assert.notEqual(firstRow.code_digest, firstCode);
  assert.equal(custody.take(first.challenge_id), null);
  const duplicate = await register(firstEmail);
  assert.equal(duplicate.accepted, true);
  assert.notEqual(duplicate.challenge_id, first.challenge_id);
  assert.equal(creates, 1);
  lostConfirm = true;
  assert.deepEqual(await service.confirm(first.challenge_id, firstCode, address), { confirmed: true });
  assert.equal((await record(firstEmail)).state, 'confirmed');
  await assert.rejects(service.confirm(first.challenge_id, firstCode, address), /SELF_SIGNUP_PROOF_INVALID/u);
  assert.equal(confirms, 1);
  const after = await db.query('SELECT (SELECT count(*) FROM tenants) AS tenants, (SELECT count(*) FROM schools) AS schools, (SELECT count(*) FROM organizations) AS organizations, (SELECT count(*) FROM access_grants) AS grants');
  assert.deepEqual(after.rows, initial.rows);
  console.log('PASS persisted registration + provider readback + single-use confirmation; 0 schools/tenants/organizations/grants added');

  const beforeEmail = 'crash-before@example.test';
  const beforeSubject = crypto.id();
  await store.reserve(crypto.id(), beforeSubject, beforeEmail, crypto.creation(beforeSubject, beforeEmail, password));
  const previousCreates = creates;
  await service.register({ email: beforeEmail, password: ['Different', 'only', '0002', '!'].join('-'), method: 'email_password' }, address);
  assert.equal(creates, previousCreates);
  assert.equal(mailbox.take(beforeEmail), null);
  await register(beforeEmail);
  localCode(beforeEmail);
  assert.equal(creates, previousCreates + 1);
  assert.equal((await record(beforeEmail)).subject_id, beforeSubject);
  const afterEmail = 'crash-after@example.test';
  const afterSubject = crypto.id();
  await store.reserve(crypto.id(), afterSubject, afterEmail, crypto.creation(afterSubject, afterEmail, password));
  await provider.create({ id: afterSubject, email: afterEmail, password });
  const alreadyCreated = creates;
  await register(afterEmail);
  localCode(afterEmail);
  assert.equal(creates, alreadyCreated);
  console.log('PASS crash-before/after-provider recovery: same keyed input and reserved UUID only; changed credentials never create or overwrite');

  lostCreate = true;
  const secondEmail = 'second@example.test';
  const second = await register(secondEmail);
  const secondCode = localCode(secondEmail);
  assert.equal((await record(secondEmail)).state, 'pending');
  const thirdEmail = 'third@example.test';
  const third = await register(thirdEmail);
  const thirdCode = localCode(thirdEmail);
  await assert.rejects(service.confirm(third.challenge_id, secondCode === thirdCode ? (thirdCode === '000000' ? '111111' : '000000') : secondCode, address), /SELF_SIGNUP_PROOF_INVALID/u);
  const wrong = secondCode === '000000' ? '111111' : '000000';
  for (let i = 0; i < 3; i++) await assert.rejects(service.confirm(second.challenge_id, wrong, address), /SELF_SIGNUP_PROOF_INVALID/u);
  await assert.rejects(service.confirm(second.challenge_id, secondCode, address), /SELF_SIGNUP_PROOF_INVALID/u);
  assert.equal((await record(secondEmail)).attempts, 3);
  const early = await service.resend(secondEmail, address);
  assert.equal(early.accepted, true);
  assert.equal(mailbox.take(secondEmail), null);
  await makeResendDue(secondEmail);
  const resent = await service.resend(secondEmail, address);
  const freshCode = localCode(secondEmail);
  assert.notEqual(resent.challenge_id, second.challenge_id);
  await assert.rejects(service.confirm(second.challenge_id, secondCode, address), /SELF_SIGNUP_PROOF_INVALID/u);
  assert.deepEqual(await service.confirm(resent.challenge_id, freshCode, address), { confirmed: true });
  console.log('PASS persisted attempt ceiling, cooldown, sibling binding and resend replacement; lost create response reconciled by reserved UUID');

  const expiryEmail = 'expired@example.test';
  const expiry = await register(expiryEmail);
  const expiryCode = localCode(expiryEmail);
  await db.query("UPDATE self_signup_registrations SET code_expires_at=clock_timestamp()-interval '1 second' WHERE email=$1", [expiryEmail]);
  await assert.rejects(service.confirm(expiry.challenge_id, expiryCode, address), /SELF_SIGNUP_PROOF_INVALID/u);
  assert.equal(await store.delivery(expiry.challenge_id), null);
  const restart = new SelfSignupService({ store: new SignupStore(database, 'practice-v1'), provider, mail, crypto: new SignupCrypto(Buffer.alloc(32, 7)), environment, floorMs: 0 });
  assert.deepEqual(await restart.confirm(third.challenge_id, thirdCode, address), { confirmed: true });
  console.log('PASS server-clock expiry and durable proof after service restart; expired source cannot deliver');

  const recoveryEmail = 'reconcile@example.test';
  const recovery = await register(recoveryEmail);
  const recoveryCode = localCode(recoveryEmail);
  failedConfirm = true;
  await assert.rejects(service.confirm(recovery.challenge_id, recoveryCode, address), /SELF_SIGNUP_CONFIRMATION_PENDING/u);
  assert.equal((await record(recoveryEmail)).state, 'confirming');
  await assert.rejects(service.confirm(recovery.challenge_id, recoveryCode, address), /SELF_SIGNUP_PROOF_INVALID/u);
  failedConfirm = false;
  await db.query('UPDATE auth.users SET email_confirmed_at=clock_timestamp() WHERE id=$1', [(await record(recoveryEmail)).subject_id]);
  assert.equal(await service.reconcile((await record(recoveryEmail)).id), true);
  console.log('PASS indeterminate provider confirmation remains consumed; internal reconciliation completes exact reserved identity');

  const swappedEmail = 'before-change@example.test';
  const swapped = await register(swappedEmail);
  const swappedCode = localCode(swappedEmail);
  const swappedSubject = (await record(swappedEmail)).subject_id;
  await db.query('UPDATE auth.users SET email=$1 WHERE id=$2', ['after-change@example.test', swappedSubject]);
  const beforeRefusal = confirms;
  await assert.rejects(service.confirm(swapped.challenge_id, swappedCode, address), /SELF_SIGNUP_CONFIRMATION_PENDING/u);
  assert.equal(confirms, beforeRefusal);
  const unconfirmed = await db.query('SELECT email_confirmed_at FROM auth.users WHERE id=$1', [swappedSubject]);
  assert.equal(unconfirmed.rows[0].email_confirmed_at, null);
  console.log('PASS provider mailbox changed after issuance: proof is quarantined and no provider confirmation is attempted');

  const concurrentEmail = 'concurrent@example.test';
  await Promise.all([register(concurrentEmail), register(concurrentEmail)]);
  const concurrentCode = localCode(concurrentEmail);
  const concurrentRow = await record(concurrentEmail);
  const competing = await Promise.allSettled([service.confirm(concurrentRow.challenge_id, concurrentCode, address), service.confirm(concurrentRow.challenge_id, concurrentCode, address)]);
  assert.equal(competing.filter((result) => result.status === 'fulfilled').length, 1);
  console.log('PASS interleaved duplicate registration and confirmation: one durable subject and one confirmation winner (single PGlite backend, not multi-connection load)');

  const isolatedStore = (version) => new SignupStore(database, version);
  for (const action of ['register', 'confirm']) {
    for (const dimension of ['address', 'mailbox', 'global']) {
      const version = `probe-${action}-${dimension}`;
      const fields = ['register_address', 'register_mailbox', 'register_global', 'confirm_address', 'confirm_mailbox', 'confirm_global'];
      const values = fields.map((field) => field === `${action}_${dimension}` ? 2 : 1000);
      await db.query(`INSERT INTO self_signup_policies VALUES($1,600,86400,3,60,3600,${values.join(',')})`, [version]);
      const testStore = isolatedStore(version);
      await db.query('DELETE FROM self_signup_budgets');
      const charges = [];
      for (let i = 0; i < 4; i++) charges.push(await testStore.charge(action, {
        address: crypto.budget('mailbox', dimension === 'address' ? 'fixed-address' : `address-${i}`),
        mailbox: crypto.budget('mailbox', dimension === 'mailbox' ? 'fixed-mailbox' : `mailbox-${i}`),
      }, crypto.budget('global', dimension === 'global' ? 'fixed-global' : `global-${i}`)));
      assert.deepEqual(charges, [true, true, false, false]);
    }
  }
  const stored = await db.query('SELECT subject_digest FROM self_signup_budgets');
  assert.ok(stored.rows.every((row) => /^[a-f0-9]{64}$/u.test(row.subject_digest)));
  console.log('PASS durable data-defined address/mailbox/global budgets for registration and confirmation: all 6 dimensions refuse over limit');

  await assert.rejects(db.query("UPDATE self_signup_policies SET attempt_limit=9 WHERE version='practice-v1'"), /SELF_SIGNUP_POLICY_IMMUTABLE/u);
  const rls = await db.query("SELECT relname,relrowsecurity FROM pg_class WHERE relname IN ('self_signup_policies','self_signup_registrations','self_signup_budgets') ORDER BY relname");
  assert.equal(rls.rows.length, 3);
  assert.ok(rls.rows.every((row) => row.relrowsecurity));
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`SET ROLE ${role}`);
    try { await assert.rejects(db.query('SELECT * FROM public.self_signup_registrations'), /permission denied/u); }
    finally { await db.exec('RESET ROLE'); }
  }
  console.log('PASS immutable policy versions, RLS on all 3 tables and denied anonymous/authenticated direct reads');
  console.log('PASS person registration persistence battery complete; no external network or Docker used');
} finally { await db.close(); }
