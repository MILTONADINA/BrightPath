import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';
const require = createRequire(import.meta.url);
const { TrialLifecycleService } = require('../../backend/src/tenancy-lifecycle/trial-lifecycle.service.ts');
const { TrialLifecycleAccess } = require('../../backend/src/tenancy-lifecycle/trial-lifecycle-access.helper.ts');

// This cross-tree proof intentionally is NOT a backend Jest spec: the canonical
// backend-only mount cannot read the migration chain. No server or provider I/O.
test('whole-chain persisted trial lifecycle candidate', { timeout: 180_000 }, async (t) => {
  const replay = await replayChain(fileURLToPath(new URL('../../supabase/migrations', import.meta.url)));
  const pg = replay.db;
  try {
    assert.deepEqual(replay.failures, []);
    console.log(`TRIAL_CHAIN PASS migrations=${replay.files.length} failures=0`);
    const day = 86_400_000;
    let at = new Date('2026-12-22T12:00:00Z');
    const initial = at;
    const portCalls = [];
    const owners = new Map();
    const policies = new Map();
    const payments = new Map();
    let refusePaymentAudit = false;
    const sql = { query: async (query) => {
      if (refusePaymentAudit && query.text.includes('INSERT INTO public.audit_logs') && query.values.includes('SAAS_TRIAL_PAYMENT_VERIFIED')) throw new Error('AUDIT_WRITE_REFUSED');
      return (await pg.query(query.text, query.values)).rows;
    } };
    const db = { ...sql, transaction: async (work) => {
      await pg.exec('BEGIN');
      try { const result = await work(sql); await pg.exec('COMMIT'); return result; }
      catch (error) { await pg.exec('ROLLBACK'); throw error; }
    } };
    const clock = { now: () => at };
    const service = new TrialLifecycleService(db, {
      verifiedOwner: async (scope) => owners.get(scope.tenantId) ?? null,
      policy: async (scope) => policies.get(scope.tenantId) ?? null,
    }, { verify: async (scope, paymentRef) => {
      portCalls.push({ ...scope, paymentRef });
      return payments.get(paymentRef) ?? null;
    } }, { assertPractice() {} }, clock);
    const access = new TrialLifecycleAccess(service, clock);
    async function fixture(identity = randomUUID()) {
      const scope = { tenantId: randomUUID(), schoolId: randomUUID() };
      const ownerId = randomUUID(); const orgId = randomUUID(); const offerId = randomUUID();
      await pg.exec('BEGIN');
      try {
        await pg.query(`INSERT INTO public.tenants(id,name,type,slug,country_code,currency,status,subscription_status)
          VALUES ($1::uuid,'Synthetic lifecycle school','school',$1::uuid::text,'KE','KES','pending','pending')`, [scope.tenantId]);
        await pg.query(`INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'Synthetic lifecycle leaf','school')`, [orgId, scope.tenantId]);
        await pg.query(`INSERT INTO public.schools(id,tenant_id,organization_id,name) VALUES ($1,$2,$3,'Synthetic lifecycle school')`, [scope.schoolId, scope.tenantId, orgId]);
        await pg.query(`INSERT INTO public.commercial_offers(id,offer_key,version,plan_code,tenant_id,country_code,currency,price_amount,billing_period,tax_code,tax_rate,entitlements,trial_days,trial_conversion,terms_ref,state,authored_by,approved_by,approved_at,valid_from,valid_to,intent_id,request_digest)
          VALUES ($1::uuid,$1::uuid::text,1,'practice',$2,'KE','KES',7500,'month','UNSPECIFIED',0,'{}',30,'none','practice-terms','approved',$3,$4,$5,$5,$6,$1::uuid::text,'offer-1')`, [offerId, scope.tenantId, ownerId, randomUUID(), initial, new Date(initial.getTime() + 366 * day)]);
        await pg.exec('COMMIT');
      } catch (error) { await pg.exec('ROLLBACK'); throw error; }
      owners.set(scope.tenantId, { subjectId: ownerId, emailIdentity: identity });
      policies.set(scope.tenantId, { version: 'practice-price-v1', offerId, offerVersion: 1, graceDays: 14, smsAllowance: 20, trialReminderDays: [7,3,1], renewalReminderDays: [0,7,13] });
      return scope;
    }
    function verified(scope, ref) {
      const p = { ...scope, paymentRef: ref, effectId: randomUUID(), quoteId: randomUUID(), provider: 'documented-simulator-port', merchantRef: 'merchant-1', offerId: policies.get(scope.tenantId).offerId, offerVersion: 1, amount: '7500.00', currency: 'KES', periodDurationMs: 90 * day };
      payments.set(ref, p); return p;
    }
    const school = await fixture('verified-owner-1');
    let ends;
    await t.test('open/replay/day-30 guard and snapshot/read/export retention', async () => {
      const first = await service.open(school); ends = new Date(first.trialEndsAt);
      assert.equal(first.daysLeft, 30);
      assert.equal(ends.getTime() - initial.getTime(), 30 * day);
      assert.equal((await service.open(school)).trialEndsAt, first.trialEndsAt);
      at = new Date(ends.getTime() - 1000);
      const request = {};
      assert.equal((await access.forRequest(request, school)).mayWrite, true);
      await access.requireWrite(request, school);
      at = ends;
      await assert.rejects(access.requireWrite(request, school), /School is read-only/);
      const after = await service.read(school);
      assert.equal(after.access.mayWrite, false);
      assert.equal(after.access.mayRead, true); assert.equal(after.access.mayExport, true);
      assert.equal((await pg.query('SELECT count(*)::int AS n FROM public.schools WHERE tenant_id=$1', [school.tenantId])).rows[0].n, 1);
      assert.equal((await pg.query("SELECT count(*)::int AS n FROM public.audit_logs WHERE tenant_id=$1 AND action='SAAS_TRIAL_START'", [school.tenantId])).rows[0].n, 1);
      console.log('TRIAL_PERSISTENCE PASS start=30d replay=unchanged boundary=read_only export=allowed retained=1');
    });
    await t.test('reminders and SMS allowance are durable, scoped and capped', async () => {
      const reminders = (await service.read(school)).reminders;
      assert.deepEqual(reminders.map((r) => r.point).sort((a,b) => b-a), [7,3,1]);
      await service.read(school);
      assert.equal((await pg.query('SELECT count(*)::int AS n FROM public.school_trial_reminders WHERE tenant_id=$1', [school.tenantId])).rows[0].n, 3);
      at = initial;
      await service.reserveTrialSms(school, 20);
      await assert.rejects(service.reserveTrialSms(school, 1), /TRIAL_SMS_UNAVAILABLE/);
      assert.equal((await service.read(school)).access.smsRemaining, 0);
      await assert.rejects(pg.query(`UPDATE public.school_trial_lifecycle SET policy = jsonb_set(policy,'{graceDays}','365') WHERE tenant_id=$1`, [school.tenantId]), /TRIAL_POLICY_IMMUTABLE/);
      console.log('TRIAL_REMINDERS PASS points=7,3,1 unique=3 sms_capped=20 policy=immutable');
    });
    await t.test('provider-only late reopening, durable replay, restriction preservation and grace', async () => {
      at = ends;
      await assert.rejects(service.payment(school, 'browser-return'), /TRIAL_PAYMENT_UNVERIFIED/);
      verified(school, 'verified-1');
      refusePaymentAudit = true;
      await assert.rejects(service.payment(school, 'verified-1'), /AUDIT_WRITE_REFUSED/);
      refusePaymentAudit = false;
      assert.equal((await pg.query('SELECT count(*)::int AS n FROM public.school_trial_payments WHERE tenant_id=$1', [school.tenantId])).rows[0].n, 0);
      assert.equal((await pg.query('SELECT count(*)::int AS n FROM public.tenant_subscription WHERE tenant_id=$1', [school.tenantId])).rows[0].n, 0);
      assert.equal((await service.read(school)).access.mode, 'read_only');
      assert.equal(await service.payment(school, 'verified-1'), 'applied');
      assert.deepEqual(portCalls.at(-1), { ...school, paymentRef: 'verified-1' });
      await access.requireWrite({}, school);
      const before = (await pg.query('SELECT * FROM public.tenant_subscription WHERE tenant_id=$1', [school.tenantId])).rows;
      assert.equal(await service.payment(school, 'verified-1'), 'replayed');
      assert.deepEqual((await pg.query('SELECT * FROM public.tenant_subscription WHERE tenant_id=$1', [school.tenantId])).rows, before);
      assert.equal((await pg.query("SELECT count(*)::int AS n FROM public.audit_logs WHERE tenant_id=$1 AND action='SAAS_TRIAL_PAYMENT_VERIFIED'", [school.tenantId])).rows[0].n, 1);
      await pg.query("UPDATE public.tenants SET status='restricted' WHERE id=$1", [school.tenantId]);
      assert.equal((await service.read(school)).access.mode, 'restricted');
      await pg.query("UPDATE public.tenants SET status='active' WHERE id=$1", [school.tenantId]);
      at = before[0].current_period_end;
      assert.equal((await service.read(school)).access.mode, 'grace');
      at = new Date(at.getTime() + 14 * day - 1);
      await access.requireWrite({}, school);
      at = new Date(at.getTime() + 1);
      const expired = await service.read(school);
      assert.equal(expired.access.mode, 'read_only'); assert.equal(expired.access.mayExport, true);
      assert.deepEqual(expired.reminders.filter((r) => r.kind === 'renewal').map((r) => r.point).sort((a,b) => a-b), [0,7,13]);
      console.log('TRIAL_PAYMENT PASS verified=reopened replay=unchanged audit=1 rollback=atomic restriction=preserved grace=14d');
    });
    await t.test('early payment preserves the complete trial then starts paid time at its end', async () => {
      at = initial;
      const early = await fixture();
      const trial = await service.open(early);
      verified(early, 'early-1');
      await service.payment(early, 'early-1');
      const paid = (await pg.query('SELECT current_period_start,current_period_end FROM public.tenant_subscription WHERE tenant_id=$1', [early.tenantId])).rows[0];
      assert.equal(paid.current_period_start.toISOString(), trial.trialEndsAt);
      assert.equal((await service.read(early)).access.mode, 'trial');
      at = paid.current_period_start;
      assert.equal((await service.read(early)).access.mode, 'paid');
      console.log('TRIAL_EARLY_PAYMENT PASS paid_start=trial_end full_trial=retained');
    });
    await t.test('owner eligibility, scope swap, rollback and direct-role refusals', async () => {
      at = initial;
      const repeat = await fixture('verified-owner-1');
      await assert.rejects(service.open(repeat), /duplicate key/);
      assert.equal((await pg.query('SELECT count(*)::int AS n FROM public.tenant_trials WHERE tenant_id=$1', [repeat.tenantId])).rows[0].n, 0);
      assert.equal((await pg.query('SELECT status FROM public.tenants WHERE id=$1', [repeat.tenantId])).rows[0].status, 'pending');
      await assert.rejects(service.read({ ...school, schoolId: repeat.schoolId }), /TRIAL_SCOPE_UNAVAILABLE/);
      const wrong = verified(repeat, 'wrong-school-1');
      wrong.tenantId = school.tenantId;
      await assert.rejects(service.payment(school, 'wrong-school-1'), /TRIAL_PAYMENT_MISMATCH/);
      const tables = ['school_trial_lifecycle','school_trial_payments','school_trial_reminders'];
      for (const table of tables) {
        const state = await pg.query('SELECT relrowsecurity FROM pg_class WHERE oid=$1::regclass', ['public.'+table]);
        assert.equal(state.rows[0].relrowsecurity, true);
      }
      for (const role of ['anon','authenticated']) {
        await pg.exec('SET ROLE '+role);
        try { for (const table of tables) await assert.rejects(pg.query('SELECT * FROM public.'+table), /permission denied/); }
        finally { await pg.exec('RESET ROLE'); }
      }
      await assert.rejects(pg.query('DELETE FROM public.school_trial_payments WHERE tenant_id=$1', [school.tenantId]), /append.only/i);
      console.log('TRIAL_ISOLATION PASS owner_once=true school_swap=refused rollback=no_orphan rls=enabled browser=denied receipts=append_only');
    });
  } finally { await pg.close(); }
});
