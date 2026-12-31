// INV-MONEY-072: two schools present one provider payment on two connections at
// the same time. Own throwaway PostgreSQL (initdb and pg_ctl), Unix socket only,
// no TCP listener and no ambient database URL.
import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import pg from 'pg';
import { replayChain } from './lib/pglite-whole-chain-replay.mjs';

const root = resolve(import.meta.dirname, '..');
const backend = createRequire(join(root, 'backend/package.json'));
backend('ts-node').register({ transpileOnly: true, project: join(root, 'backend/tsconfig.json') });
const { TrialLifecycleService } = backend('./src/tenancy-lifecycle/trial-lifecycle.service.ts');

const day = 86_400_000;
const at = new Date('2026-12-22T12:00:00Z');
const reference = 'reference-1';

async function school(db, label) {
  const scope = { tenantId: randomUUID(), schoolId: randomUUID() };
  const [ownerId, organizationId, offerId] = [randomUUID(), randomUUID(), randomUUID()];
  await db.query('BEGIN');
  await db.query(
    `INSERT INTO public.tenants(id,name,type,slug,country_code,currency,status,subscription_status)
     VALUES ($1::uuid,$2,'school',$1::uuid::text,'KE','KES','pending','pending')`,
    [scope.tenantId, label],
  );
  await db.query(`INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,$3,'school')`, [organizationId, scope.tenantId, label]);
  await db.query(`INSERT INTO public.schools(id,tenant_id,organization_id,name) VALUES ($1,$2,$3,$4)`, [scope.schoolId, scope.tenantId, organizationId, label]);
  await db.query(
    `INSERT INTO public.commercial_offers(id,offer_key,version,plan_code,tenant_id,country_code,currency,price_amount,billing_period,tax_code,tax_rate,entitlements,trial_days,trial_conversion,terms_ref,state,authored_by,approved_by,approved_at,valid_from,valid_to,intent_id,request_digest)
     VALUES ($1::uuid,$1::uuid::text,1,'practice',$2,'KE','KES',7500,'month','UNSPECIFIED',0,'{}',30,'none','practice-terms','approved',$3,$4,$5,$5,$6,$1::uuid::text,'offer-1')`,
    [offerId, scope.tenantId, ownerId, randomUUID(), at, new Date(at.getTime() + 366 * day)],
  );
  await db.query('COMMIT');
  return { scope, ownerId, offerId, label };
}

/** The service over one connection; `held` pauses its transaction after the receipt insert. */
function serviceOn(db, schools, held) {
  const run = async (query) => {
    const rows = (await db.query(query.text, query.values)).rows;
    if (held && /INSERT INTO public\.school_trial_payments/.test(query.text)) await held();
    return rows;
  };
  const byTenant = (scope) => schools.find((each) => each.scope.tenantId === scope.tenantId);
  return new TrialLifecycleService(
    {
      query: run,
      transaction: async (work) => {
        await db.query('BEGIN');
        try {
          const result = await work({ query: run });
          await db.query('COMMIT');
          return result;
        } catch (error) {
          await db.query('ROLLBACK');
          throw error;
        }
      },
    },
    {
      verifiedOwner: async (scope) => ({ subjectId: byTenant(scope).ownerId, emailIdentity: byTenant(scope).label }),
      policy: async (scope) => ({
        version: 'practice-price-v1', offerId: byTenant(scope).offerId, offerVersion: 1,
        graceDays: 14, smsAllowance: 0, trialReminderDays: [7], renewalReminderDays: [],
      }),
    },
    {
      // A provider answer that names the asking school: only storage can refuse.
      verify: async (scope, paymentRef) => ({
        ...scope, paymentId: paymentRef, paymentRef, effectId: randomUUID(), quoteId: randomUUID(),
        provider: 'practice-provider', merchantRef: 'account-1', offerId: byTenant(scope).offerId,
        offerVersion: 1, amount: '7500.00', currency: 'KES', periodDurationMs: 90 * day,
      }),
    },
    { assertPractice() {} },
    { now: () => at },
  );
}

test('INV-MONEY-072 one provider payment presented by two schools at once opens exactly one', { timeout: 300000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'bp-job-signup-pay-'));
  const data = join(dir, 'data');
  const clients = [];
  let started = false;
  const command = (name, args) => execFileSync(name, args, { encoding: 'utf8', stdio: 'pipe' });
  try {
    command('initdb', ['-D', data, '-A', 'trust', '--no-locale', '-E', 'UTF8']);
    command('pg_ctl', ['-D', data, '-l', join(dir, 'postgres.log'), '-o', `-k ${dir} -h '' -p 5432`, '-w', 'start']);
    started = true;
    const connect = async (application_name) => {
      const db = new pg.Client({ host: dir, database: 'postgres', application_name });
      db.on('notice', () => {});
      await db.connect(); clients.push(db); return db;
    };
    const admin = await connect('bp-job-signup-pay-admin');
    const { files, failures } = await replayChain(join(root, 'supabase/migrations'), {
      database: { exec: (sql) => admin.query(sql) },
    });
    assert.deepEqual(failures, []);
    console.log(`SIGNUP-PAY PostgreSQL migration replay: migrations=${files.length} failures=0`);
    const schools = [await school(admin, 'Synthetic school one'), await school(admin, 'Synthetic school two')];
    for (const each of schools) await serviceOn(admin, schools).open(each.scope);

    let inserted, release;
    const receiptInserted = new Promise((done) => { inserted = done; });
    const continueWinner = new Promise((done) => { release = done; });
    const winner = serviceOn(await connect('bp-job-signup-pay-winner'), schools, async () => { inserted(); await continueWinner; });
    const loser = serviceOn(await connect('bp-job-signup-pay-loser'), schools);
    const first = winner.payment(schools[0].scope, reference);
    await receiptInserted;
    const second = loser.payment(schools[1].scope, reference);
    // Attached at once, so an early rejection is never unhandled.
    const refused = assert.rejects(second, /TRIAL_PAYMENT_CLAIMED/);
    try {
      let waiting = [];
      for (let attempt = 0; attempt < 100 && waiting[0]?.wait_event_type !== 'Lock'; attempt += 1) {
        await admin.query('SELECT pg_sleep(0.1)');
        waiting = (await admin.query(`SELECT wait_event_type FROM pg_stat_activity
          WHERE application_name='bp-job-signup-pay-loser'`)).rows;
      }
      assert.deepEqual(waiting, [{ wait_event_type: 'Lock' }], 'the second school waits on the uncommitted receipt');
    } finally { release(); }
    assert.equal(await first, 'applied');
    await refused;

    const receipts = (await admin.query('SELECT tenant_id FROM public.school_trial_payments')).rows;
    assert.deepEqual(receipts, [{ tenant_id: schools[0].scope.tenantId }]);
    const state = async (each) => (await admin.query(
      `SELECT t.subscription_status AS status,
         (SELECT count(*)::int FROM public.tenant_subscription s WHERE s.tenant_id = t.id) AS subscriptions
       FROM public.tenants t WHERE t.id = $1`, [each.scope.tenantId])).rows[0];
    assert.deepEqual(await state(schools[0]), { status: 'active', subscriptions: 1 });
    assert.deepEqual(await state(schools[1]), { status: 'trialing', subscriptions: 0 });
    console.log('SIGNUP-PAY contention: two connections, one receipt, one school opened, the other refused with nothing written');
  } finally {
    await Promise.all(clients.map((client) => client.end()));
    if (started) command('pg_ctl', ['-D', data, '-m', 'fast', '-w', 'stop']);
  }
});
