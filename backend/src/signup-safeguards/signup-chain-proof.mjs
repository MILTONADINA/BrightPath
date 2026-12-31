import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// Standalone cross-repository proof, not a backend-only Jest mount escape.
// Run from the checkout root: node --import tsx backend/src/signup-safeguards/signup-chain-proof.mjs
const root = process.cwd();
const { replayChain } = await import(
  pathToFileURL(join(root, 'scripts/lib/pglite-whole-chain-replay.mjs')).href
);
const require = createRequire(import.meta.url);
const { SignupBudgetsService } = require('./signup-budgets.service.ts');
const { SignupProgressService } = require('./signup-progress.service.ts');
const {
  SignupContinuationService,
} = require('./signup-continuation.service.ts');
const { SignupReaperService } = require('./signup-reaper.service.ts');
const { SignupTrialService } = require('./signup-trial.service.ts');
const {
  ceremonyDigest,
} = require('../auth/web-ceremonies/ceremony-digest.helper.ts');
const migration = '20261229205400_signup_safeguards.sql';
assert.equal(
  readFileSync(
    join(root, 'supabase/migrations/20261229205500_signup_sms_scope.sql'),
    'utf8',
  ).trimEnd(),
  readFileSync(
    new URL('./signup-sms-scope.spec-helper.sql', import.meta.url),
    'utf8',
  ).trimEnd(),
);
assert.equal(
  readFileSync(join(root, 'supabase/migrations', migration), 'utf8').trimEnd(),
  readFileSync(
    new URL('./signup-schema.spec-helper.sql', import.meta.url),
    'utf8',
  ).trimEnd(),
);
const { db, files, failures } = await replayChain(
  join(root, 'supabase/migrations'),
);
try {
  assert.deepEqual(failures, []);
  assert.ok(files.includes(migration));
  console.log(
    `PASS whole-chain replay: ${files.length} migrations, 0 failures`,
  );
  // Tagged statements, bound as Prisma binds them: a string is text (25) and a
  // date timestamptz (1184), so a missing uuid or jsonb cast fails here.
  const bind = (client) => ({
    query: ({ text, values }) =>
      client.query(text, values, {
        paramTypes: values.map((value) =>
          typeof value === 'string' ? 25 : value instanceof Date ? 1184 : 0,
        ),
      }),
  });
  const database = {
    transaction: (work) => db.transaction((tx) => work(bind(tx))),
  };
  const sql = (text, values = []) => db.query(text, values);
  const tenant = '00000000-0000-4000-8000-000000000001';
  const organization = '00000000-0000-4000-8000-000000000002';
  const school = '00000000-0000-4000-8000-000000000003';
  const subject = '00000000-0000-4000-8000-000000000004';
  // Canonical leaf/profile constraints are deferred to commit: create the
  // aggregate together, just like the school's real provisioning transaction.
  await sql('BEGIN');
  await sql(
    `INSERT INTO public.tenants
      (id, name, type, slug, status, subscription_status, subscription_tier, country_code, currency, timezone)
    VALUES ($1, 'Practice signup school', 'school', 'signup-proof', 'pending', 'pending', NULL, 'KE', 'KES', 'Africa/Nairobi')`,
    [tenant],
  );
  await sql(
    `INSERT INTO public.organizations (id, tenant_id, name, type, parent_organization_id, is_active)
    VALUES ($1,$2,'Practice signup leaf','school',NULL,true)`,
    [organization, tenant],
  );
  await sql(
    `INSERT INTO public.schools (id, tenant_id, organization_id, name)
    VALUES ($1,$2,$3,'Practice signup school')`,
    [school, tenant, organization],
  );
  await sql('COMMIT');
  // Exercise every candidate write as the real backend database role.
  await sql('SET ROLE service_role');
  const mailbox = 'owner@school.example';
  const identities = {
    digest: (kind, value) => ceremonyDigest(`practice-only-${kind}`, value),
    device: async (value) => value,
    verifiedOwner: async () => ({
      subjectId: subject,
      mailboxDigest: identities.digest('mailbox', mailbox),
    }),
    schoolBinding: async () => ({
      tenantId: tenant,
      schoolId: school,
      schoolIdentity: 'canonical-school-1',
    }),
  };
  const delivered = [];
  const delivery = {
    deliver: async (value) => {
      delivered.push(value);
    },
  };
  const runtime = { practice: true, releaseRestricted: false };
  const budgets = new SignupBudgetsService(database, identities, runtime);
  const progress = new SignupProgressService(database, identities, runtime);
  const continuation = new SignupContinuationService(
    database,
    identities,
    delivery,
    runtime,
  );
  const reaper = new SignupReaperService(database, runtime);
  const trials = new SignupTrialService(
    database,
    identities,
    { authorize: async () => {} },
    runtime,
  );
  await budgets.publish({
    version: 'chain-practice-1',
    windowSeconds: 3600,
    limits: { address: 10, mailbox: 10, device: 10, global: 10 },
    unconfirmedSeconds: 3600,
    confirmedWithoutSchoolSeconds: 7200,
    continuationSeconds: 600,
    trialSmsAllowance: 3,
  });
  let sequence = 10;
  const uuid = () =>
    `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`;
  const reserve = async (mail, purpose) => {
    const id = uuid();
    assert.deepEqual(
      await budgets.reserve({
        requestId: id,
        purpose,
        policyVersion: 'chain-practice-1',
        mailbox: mail,
        address: '192.0.2.1',
        deviceHandle: 'device-1',
      }),
      { admitted: true },
    );
    return id;
  };
  const registration = await progress.register({
    id: uuid(),
    mailbox,
    reservationId: await reserve(mailbox, 'registration'),
  });
  const confirmed = await progress.confirm(registration.id);
  await progress.attachSchool(registration.id);
  const checkpoint = { quoteRef: 'quote-1', paymentAttemptRef: 'attempt-1' };
  const saved = await progress.checkpoint({
    id: registration.id,
    revision: confirmed.revision,
    step: 'payment_pending',
    checkpoint,
  });
  assert.deepEqual(
    await continuation.issue({
      mailbox,
      reservationId: await reserve(mailbox, 'continuation'),
    }),
    { accepted: true },
  );
  assert.equal(delivered.length, 1);
  assert.deepEqual(await continuation.consume(delivered[0].continuation), {
    registrationId: registration.id,
    step: 'payment_pending',
    revision: saved.revision,
    checkpoint,
  });
  await assert.rejects(
    continuation.consume(delivered[0].continuation),
    /SIGNUP_CONTINUATION_INVALID/,
  );
  const claimId = uuid();
  const claim = await database.transaction((tx) =>
    trials.claimInTransaction(tx, {
      id: claimId,
      registrationId: registration.id,
    }),
  );
  assert.equal(claim.sms_allowance, 3);
  await assert.rejects(
    database.transaction((tx) =>
      trials.claimInTransaction(tx, {
        id: uuid(),
        registrationId: registration.id,
      }),
    ),
    /SIGNUP_SECOND_TRIAL_DECISION_REQUIRED/,
  );
  const decisionId = uuid();
  await trials.allowSecondTrial({
    id: decisionId,
    registrationId: registration.id,
    actorId: subject,
    reason: 'Practice exception review',
  });
  await database.transaction((tx) =>
    trials.claimInTransaction(tx, {
      id: uuid(),
      registrationId: registration.id,
      decisionId,
    }),
  );
  assert.equal(
    await trials.spendSms({
      id: uuid(),
      claimId,
      count: 3,
      tenantId: tenant,
      schoolId: school,
    }),
    true,
  );
  assert.equal(
    await trials.spendSms({
      id: uuid(),
      claimId,
      count: 1,
      tenantId: tenant,
      schoolId: school,
    }),
    false,
  );
  const abandoned = await progress.register({
    id: uuid(),
    mailbox: 'abandoned@school.example',
    reservationId: await reserve('abandoned@school.example', 'registration'),
  });
  await sql(
    "UPDATE public.signup_safeguard_registrations SET expires_at=clock_timestamp()-interval '1 second'",
  );
  assert.equal((await reaper.reap({ limit: 1, dryRun: true })).length, 1);
  assert.deepEqual(await reaper.reap({ limit: 1, dryRun: false }), [
    {
      action: 'signup.unconfirmed_expired',
      registrationId: abandoned.id,
      dryRun: false,
    },
  ]);
  assert.equal(
    (
      await sql('SELECT id FROM public.schools WHERE tenant_id=$1 AND id=$2', [
        tenant,
        school,
      ])
    ).rows.length,
    1,
  );
  const status = await sql(
    'SELECT status,subscription_status FROM public.tenants WHERE id=$1',
    [tenant],
  );
  assert.equal(status.rows[0].status, 'pending');
  assert.equal(status.rows[0].subscription_status, 'pending');
  await sql('SET ROLE service_role');
  assert.equal(
    (
      await sql(
        'SELECT id FROM public.signup_safeguard_registrations WHERE tenant_id=$1',
        [tenant],
      )
    ).rows.length,
    1,
  );
  await sql('RESET ROLE');
  await sql('SET ROLE authenticated');
  await assert.rejects(
    sql('SELECT * FROM public.signup_safeguard_registrations'),
    /permission denied/,
  );
  await sql('RESET ROLE');
  console.log(
    'PASS persistence: policy, four budgets, reservations, registration, confirmation, school binding, checkpoint, continuation issue/consume, trial claim/override, SMS spend and audited reaper',
  );
  console.log(
    'PASS handoff: exact saved payment step and quote/payment references; replay denied; school data retained and tenant still pending',
  );
  console.log(
    'PASS authorization: service_role adapter access; authenticated schema refusal; no school entitlement granted',
  );
} finally {
  await db.close();
}
