// Executed separately from backend-only Jest: explicit repository path, no environment file.
// Proves, on the replayed migration chain, what the sign-up tables refuse.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const root = process.env.BP_SIGNUP_REPO_ROOT;
assert(root, 'BP_SIGNUP_REPO_ROOT must name the checkout explicitly');
require('ts-node').register({
  transpileOnly: true,
  project: join(root, 'backend/tsconfig.json'),
});
const {
  TrialLifecycleService,
} = require('../tenancy-lifecycle/trial-lifecycle.service.ts');
const {
  SignupVerifiedPayment,
} = require('./signup-verified-payment.helper.ts');

/** Every table this module's migrations create. */
const TABLES = [
  'commercial_policy_drafts',
  'commercial_policy_publications',
  'school_signup_commits',
  'school_signup_founder_authorizations',
  'school_signup_memberships',
  'school_signup_operator_decisions',
  'school_signup_policy_versions',
  'school_trial_lifecycle',
  'school_trial_payments',
  'school_trial_reminders',
  'self_signup_budgets',
  'self_signup_policies',
  'self_signup_registrations',
  'signup_pre_school_sessions',
  'signup_safeguard_audit',
  'signup_safeguard_budgets',
  'signup_safeguard_continuations',
  'signup_safeguard_policies',
  'signup_safeguard_registrations',
  'signup_safeguard_reservations',
  'signup_safeguard_sms_spends',
  'signup_safeguard_trial_claims',
  'signup_safeguard_trial_decisions',
];
const TENANT_TABLES = [
  'school_signup_commits',
  'school_signup_founder_authorizations',
  'school_signup_memberships',
  'school_trial_lifecycle',
  'school_trial_payments',
  'school_trial_reminders',
  'signup_safeguard_sms_spends',
  'signup_safeguard_trial_claims',
];
const BROWSER_ROLES = ['anon', 'authenticated'];
const PRIVILEGES = [
  'SELECT',
  'INSERT',
  'UPDATE',
  'DELETE',
  'TRUNCATE',
  'REFERENCES',
  'TRIGGER',
];
const day = 86_400_000;

async function as(db, role, work) {
  await db.exec(`SET ROLE ${role}`);
  try {
    return await work();
  } finally {
    await db.exec('RESET ROLE');
  }
}

async function browserRefusals(db) {
  assert.equal(
    (
      await db.query(
        "SELECT count(*)::int AS n FROM pg_namespace WHERE nspname = 'signup_safeguards'",
      )
    ).rows[0].n,
    0,
    'no sign-up table may live outside schema public',
  );
  // The data API roles hold schema usage in a hosted database. Granted here so
  // that every refusal below is the table's own, never the schema's.
  await db.exec('GRANT USAGE ON SCHEMA public TO anon, authenticated');
  for (const table of TABLES) {
    const state = await db.query(
      `SELECT c.relrowsecurity AS rls,
         (SELECT count(*)::int FROM pg_policies p
           WHERE p.schemaname = 'public' AND p.tablename = c.relname
             AND p.permissive = 'RESTRICTIVE' AND p.cmd = 'ALL'
             AND p.roles::text[] @> ARRAY['anon','authenticated']
             AND p.qual = 'false' AND p.with_check = 'false') AS deny,
         (SELECT count(*)::int FROM pg_policies p
           WHERE p.schemaname = 'public' AND p.tablename = c.relname
             AND p.permissive = 'PERMISSIVE') AS permissive,
         (SELECT count(*)::int FROM aclexplode(c.relacl) a WHERE a.grantee = 0) AS public_grants
       FROM pg_class c WHERE c.oid = to_regclass('public.' || $1)`,
      [table],
    );
    assert.deepEqual(
      state.rows,
      [{ rls: true, deny: 1, permissive: 0, public_grants: 0 }],
      `${table}: row security, one deny-all policy and no PUBLIC grant`,
    );
    for (const role of BROWSER_ROLES) {
      for (const privilege of PRIVILEGES) {
        const held = await db.query(
          'SELECT has_table_privilege($1, $2, $3) AS held',
          [role, `public.${table}`, privilege],
        );
        assert.equal(
          held.rows[0].held,
          false,
          `${role} ${privilege} on ${table}`,
        );
      }
      await as(db, role, async () => {
        for (const statement of [
          `SELECT * FROM public.${table}`,
          `INSERT INTO public.${table} DEFAULT VALUES`,
          `DELETE FROM public.${table}`,
        ])
          await assert.rejects(
            db.query(statement),
            new RegExp(`permission denied for table ${table}$`),
            `${role}: ${statement}`,
          );
      });
    }
  }
  for (const role of BROWSER_ROLES) {
    const held = await db.query(
      "SELECT has_sequence_privilege($1, 'public.signup_safeguard_audit_id_seq', 'USAGE, SELECT, UPDATE') AS held",
      [role],
    );
    assert.equal(held.rows[0].held, false, `${role} on the audit sequence`);
  }
  console.log(
    `PASS browser roles: ${TABLES.length} tables, no read, write or PUBLIC grant`,
  );
}

/** The tables a migration header declares in a closed catalogue class. */
function declaredClosedClass() {
  const directory = join(root, 'supabase/migrations');
  return new Set(
    readdirSync(directory)
      .filter((name) => name.endsWith('.sql'))
      .flatMap((name) => [
        ...readFileSync(join(directory, name), 'utf8').matchAll(
          /^--\s+(\w+)\s+(?:PLATFORM_CATALOGUE|PROVISIONING|CONTROL_PLANE|SYSTEM_IDENTITY_EMAIL)\b/gm,
        ),
      ])
      .map((match) => match[1]),
  );
}

/** The role the backend's direct connection acts as still reaches the tables. */
async function servicePath(db) {
  await as(db, 'service_role', async () => {
    await db.query(
      `INSERT INTO public.signup_safeguard_policies (version, data)
       VALUES ('proof-1', '{"version":"proof-1"}')`,
    );
    await db.query(
      `INSERT INTO public.signup_safeguard_budgets VALUES ('proof-1','global','digest-1',1,1)`,
    );
    await db.query(
      `UPDATE public.signup_safeguard_budgets SET used = used + 1 WHERE version = 'proof-1'`,
    );
    await db.query(
      `INSERT INTO public.signup_safeguard_audit (action) VALUES ('proof')`,
    );
    const rows = await db.query(
      `SELECT used FROM public.signup_safeguard_budgets WHERE version = 'proof-1'`,
    );
    assert.deepEqual(rows.rows, [{ used: 2 }]);
  });
  // The move out of a private schema must not widen what the service role holds.
  const updatable = [
    'budgets',
    'continuations',
    'registrations',
    'reservations',
    'trial_claims',
    'trial_decisions',
  ];
  for (const table of TABLES.filter((t) => t.startsWith('signup_safeguard_'))) {
    const held = await db.query(
      `SELECT has_table_privilege('service_role', $1, 'DELETE') AS removes,
         has_table_privilege('service_role', $1, 'TRUNCATE') AS truncates,
         has_table_privilege('service_role', $1, 'UPDATE') AS updates`,
      [`public.${table}`],
    );
    assert.deepEqual(
      held.rows,
      [
        {
          removes: false,
          truncates: false,
          updates: updatable.includes(table.slice('signup_safeguard_'.length)),
        },
      ],
      `service_role on ${table}`,
    );
  }
  // A narrower GRANT changes nothing while the default ALL is still held.
  for (const [table, declared] of [
    ['self_signup_policies', ['SELECT', 'INSERT']],
    ['self_signup_registrations', ['SELECT', 'INSERT', 'UPDATE']],
    ['self_signup_budgets', ['SELECT', 'INSERT', 'UPDATE']],
  ]) {
    const held = [];
    for (const privilege of PRIVILEGES) {
      const answer = await db.query(
        "SELECT has_table_privilege('service_role', $1, $2) AS held",
        [`public.${table}`, privilege],
      );
      if (answer.rows[0].held) held.push(privilege);
    }
    assert.deepEqual(held, declared, `service_role on ${table}`);
  }
  console.log('PASS service path: insert, update, read and audit as service_role');
}

async function school(db, label, initial) {
  const scope = { tenantId: randomUUID(), schoolId: randomUUID() };
  const [ownerId, organizationId, offerId] = [
    randomUUID(),
    randomUUID(),
    randomUUID(),
  ];
  await db.exec('BEGIN');
  await db.query(
    `INSERT INTO public.tenants(id,name,type,slug,country_code,currency,status,subscription_status)
     VALUES ($1::uuid,$2,'school',$1::uuid::text,'KE','KES','pending','pending')`,
    [scope.tenantId, label],
  );
  await db.query(
    `INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,$3,'school')`,
    [organizationId, scope.tenantId, label],
  );
  await db.query(
    `INSERT INTO public.schools(id,tenant_id,organization_id,name) VALUES ($1,$2,$3,$4)`,
    [scope.schoolId, scope.tenantId, organizationId, label],
  );
  await db.query(
    `INSERT INTO public.commercial_offers(id,offer_key,version,plan_code,tenant_id,country_code,currency,price_amount,billing_period,tax_code,tax_rate,entitlements,trial_days,trial_conversion,terms_ref,state,authored_by,approved_by,approved_at,valid_from,valid_to,intent_id,request_digest)
     VALUES ($1::uuid,$1::uuid::text,1,'practice',$2,'KE','KES',7500,'month','UNSPECIFIED',0,'{}',30,'none','practice-terms','approved',$3,$4,$5,$5,$6,$1::uuid::text,'offer-1')`,
    [
      offerId,
      scope.tenantId,
      ownerId,
      randomUUID(),
      initial,
      new Date(initial.getTime() + 366 * day),
    ],
  );
  await db.exec('COMMIT');
  return { scope, ownerId, offerId, label };
}

/** One provider payment, offered to two schools, opens exactly one of them. */
async function onePaymentOneSchool(db) {
  const at = new Date('2026-12-22T12:00:00Z');
  const first = await school(db, 'Synthetic school one', at);
  const second = await school(db, 'Synthetic school two', at);
  const byTenant = new Map(
    [first, second].map((each) => [each.scope.tenantId, each]),
  );
  const reference = { account: 'account-1', payment: 'provider-reference-1' };
  // Each school pays under its own payment id; the provider reference is shared.
  const [firstPayment, secondPayment, otherMerchantPayment] = [
    randomUUID(),
    randomUUID(),
    randomUUID(),
  ];
  const quotes = new Map();
  const quoteOf = (id) => quotes.get(id) ?? quotes.set(id, randomUUID()).get(id);
  const sql = {
    query: async (query) => (await db.query(query.text, query.values)).rows,
  };
  const service = new TrialLifecycleService(
    {
      ...sql,
      transaction: (work) =>
        db.transaction((tx) =>
          work({
            query: async (query) =>
              (await tx.query(query.text, query.values)).rows,
          }),
        ),
    },
    {
      verifiedOwner: async (scope) => ({
        subjectId: byTenant.get(scope.tenantId).ownerId,
        emailIdentity: byTenant.get(scope.tenantId).label,
      }),
      policy: async (scope) => ({
        version: 'practice-price-v1',
        offerId: byTenant.get(scope.tenantId).offerId,
        offerVersion: 1,
        graceDays: 14,
        smsAllowance: 0,
        trialReminderDays: [7],
        renewalReminderDays: [],
      }),
    },
    // The real sign-up bridge over a payments owner that answers for the asking
    // school: only storage can refuse the provider's reference.
    new SignupVerifiedPayment(
      {
        reserved: async () => ({
          provider: 'practice-provider',
          merchant: reference.account,
        }),
        reconcile: async (scope) => ({
          status: 'paid',
          provider: 'practice-provider',
          merchant: reference.account,
          binding: { providerRef: reference.payment },
          expected: {
            ...scope,
            quoteId: quoteOf(scope.paymentId),
            amountMinor: '750000',
            currency: 'KES',
          },
        }),
      },
      {
        read: async (scope, paid) => [
          {
            quoteId: paid.quoteId,
            offerId: byTenant.get(scope.tenantId).offerId,
            offerVersion: 1,
            amount: '7500.00',
            currency: 'KES',
            periodDurationMs: 90 * day,
          },
        ],
      },
    ),
    { assertPractice() {} },
    { now: () => at },
  );
  await service.open(first.scope);
  await service.open(second.scope);
  assert.equal(await service.payment(first.scope, firstPayment), 'applied');
  assert.equal(await service.payment(first.scope, firstPayment), 'replayed');
  await assert.rejects(
    service.payment(second.scope, secondPayment),
    /TRIAL_PAYMENT_CLAIMED/,
  );
  const after = await db.query(
    `SELECT (SELECT count(*)::int FROM public.school_trial_payments) AS payments,
       (SELECT count(*)::int FROM public.tenant_subscription WHERE tenant_id = $1) AS second_subscription,
       (SELECT subscription_status FROM public.tenants WHERE id = $1) AS second_status`,
    [second.scope.tenantId],
  );
  assert.deepEqual(after.rows, [
    { payments: 1, second_subscription: 0, second_status: 'trialing' },
  ]);
  // The same reference of another merchant account is another payment.
  reference.account = 'account-2';
  assert.equal(
    await service.payment(second.scope, otherMerchantPayment),
    'applied',
  );
  console.log(
    'PASS one payment one school: second school refused with nothing written; another merchant account accepted',
  );
  for (const statement of [
    'UPDATE public.school_trial_payments SET payment_ref = payment_ref',
    'DELETE FROM public.school_trial_payments',
    'TRUNCATE public.school_trial_payments',
  ])
    await assert.rejects(db.query(statement), /append-only/, statement);
  console.log('PASS payment history: no update, delete or truncate');
}

/** A trial row is one school's (keyed by tenant and school), and the canonical
 * trial table still allows one trial, so one row, per tenant. */
async function oneTrialPerTenant(db) {
  const key = await db.query(
    `SELECT string_agg(a.attname, ',' ORDER BY k.ordinality) AS columns
       FROM pg_index i
       CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY AS k(attnum, ordinality)
       JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k.attnum
      WHERE i.indrelid = 'public.school_trial_lifecycle'::regclass AND i.indisprimary`,
  );
  assert.deepEqual(key.rows, [{ columns: 'tenant_id,school_id' }]);
  const { rows } = await db.query(
    'SELECT tenant_id, trial_id, owner_id, policy FROM public.school_trial_lifecycle LIMIT 1',
  );
  const [organizationId, schoolId] = [randomUUID(), randomUUID()];
  await db.exec('BEGIN');
  try {
    await db.query(
      `INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Second school','school')`,
      [organizationId, rows[0].tenant_id],
    );
    await db.query(
      `INSERT INTO public.schools(id,tenant_id,organization_id,name) VALUES ($1,$2,$3,'Second school')`,
      [schoolId, rows[0].tenant_id, organizationId],
    );
    await assert.rejects(
      db.query(
        `INSERT INTO public.school_trial_lifecycle(tenant_id,school_id,trial_id,owner_id,owner_digest,policy)
         VALUES ($1,$2,$3,$4,'second-digest',$5)`,
        [
          rows[0].tenant_id,
          schoolId,
          rows[0].trial_id,
          rows[0].owner_id,
          rows[0].policy,
        ],
      ),
      /school_trial_lifecycle_trial_id_key/,
    );
  } finally {
    await db.exec('ROLLBACK');
  }
  await assert.rejects(
    db.query(
      `INSERT INTO public.tenant_trials
         SELECT (jsonb_populate_record(t, jsonb_build_object('id', gen_random_uuid(), 'intent_id', 'second-trial'))).*
         FROM public.tenant_trials t WHERE t.tenant_id = $1`,
      [rows[0].tenant_id],
    ),
    /tenant_trials_tenant_key/,
  );
  console.log('PASS one trial per tenant: the row is keyed per school and a second trial is refused');
}

/** Even a browser role that was granted SELECT again reads no tenant's row. */
async function tenantRowsStayClosed(db) {
  for (const table of TENANT_TABLES) {
    assert.equal(
      (
        await db.query(
          `SELECT count(*)::int AS n FROM information_schema.columns
           WHERE table_schema = 'public' AND table_name = $1 AND column_name = 'tenant_id' AND is_nullable = 'NO'`,
          [table],
        )
      ).rows[0].n,
      1,
      `${table} carries a required tenant_id`,
    );
  }
  // A table whose every row belongs to one school is tenant-scoped, never a
  // closed platform class (INV-TENANCY-029).
  assert.deepEqual(
    TENANT_TABLES.filter((table) => declaredClosedClass().has(table)),
    [],
    'a table with a required tenant_id declares a closed platform class',
  );
  const stored = await db.query(
    'SELECT count(DISTINCT tenant_id)::int AS tenants FROM public.school_trial_payments',
  );
  assert.equal(stored.rows[0].tenants, 2);
  await db.exec('BEGIN');
  try {
    await db.exec(
      'GRANT SELECT ON public.school_trial_payments, public.school_trial_lifecycle TO authenticated',
    );
    await db.query(
      `SELECT set_config('request.jwt.claims', json_build_object('tenant_id',
         (SELECT tenant_id FROM public.school_trial_payments LIMIT 1))::text, true)`,
    );
    await db.exec('SET LOCAL ROLE authenticated');
    for (const table of ['school_trial_payments', 'school_trial_lifecycle'])
      assert.deepEqual(
        (await db.query(`SELECT * FROM public.${table}`)).rows,
        [],
        `${table} answers no row to a browser role`,
      );
  } finally {
    await db.exec('ROLLBACK');
  }
  console.log('PASS tenant rows: two tenants stored, a browser role reads none');
}

async function main() {
  const { replayChain } = await import(
    pathToFileURL(join(root, 'scripts/lib/pglite-whole-chain-replay.mjs')).href
  );
  const replay = await replayChain(join(root, 'supabase/migrations'));
  const db = replay.db;
  try {
    assert.deepEqual(replay.failures, []);
    console.log(`REPLAY files=${replay.files.length} failures=0`);
    await browserRefusals(db);
    await servicePath(db);
    await onePaymentOneSchool(db);
    await oneTrialPerTenant(db);
    await tenantRowsStayClosed(db);
  } finally {
    await db.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
