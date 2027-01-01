// Calendar contract, charge ownership and typed evidence on the replayed chain.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
require('ts-node/register/transpile-only');
const { BillingPeriodStore } = require('./billing-period.store.ts');
const { PriceListBillingPrices } = require('./billing-price-list.adapter.ts');
const input = JSON.parse(
  await new Promise((resolve) => {
    let text = '';
    process.stdin.on('data', (chunk) => (text += chunk));
    process.stdin.on('end', () => resolve(text));
  }),
);
const { replayChain } = await import(pathToFileURL(input.replayScript).href);
const { db, failures } = await replayChain(input.migrations);
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const code = async (work) => {
  try {
    await work();
    return 'resolved';
  } catch (error) {
    return error.code && /^BILLING_/.test(error.code)
      ? error.code
      : error.message;
  }
};
const sql = { query: (text, values = []) => db.query(text, [...values]) };
try {
  assert.deepEqual(failures, []);
  const out = {};
  out.jsonColumns = (
    await db.query(
      `SELECT table_name || '.' || column_name AS c FROM information_schema.columns
       WHERE table_schema='public' AND table_name LIKE 'platform_billing_%'
         AND data_type IN ('json','jsonb')`,
    )
  ).rows.map((r) => r.c);
  const calendar = (version, starts, ends, published) =>
    db.query(
      `INSERT INTO public.billing_term_calendars(country,version,starts_at,ends_at,provenance${published ? ',published_at' : ''})
       VALUES ('KE',$1,$2,$3,'test'${published ? ',$4' : ''})`,
      [version, starts, ends, ...(published ? [published] : [])],
    );
  await calendar('v1', '2026-01-05Z', '2026-04-03Z', '2025-10-01Z');
  await calendar('v1', '2026-05-04Z', '2026-08-07Z', '2025-10-01Z');
  await calendar('v2', '2026-01-05Z', '2026-04-10Z', '2025-11-01Z');
  out.overlap = await code(() =>
    calendar('v2', '2026-04-01Z', '2026-05-01Z', '2025-11-01Z'),
  );
  const store = new BillingPeriodStore(sql, {
    tenantId: uuid(1),
    schoolId: uuid(2),
    subscriptionId: uuid(3),
    country: 'KE',
  });
  const now = new Date('2025-12-01Z');
  out.current = await store.calendar('2026-01-05T00:00:00.000Z', now);
  out.dropped = await code(() =>
    store.calendar('2026-05-04T00:00:00.000Z', now),
  );
  out.droppedInstant = await code(() =>
    store.termContaining('2026-06-01T00:00:00.000Z', now),
  );
  await db.exec('SET ROLE service_role');
  out.serviceInsert = await code(() =>
    calendar('v3', '2027-01-04Z', '2027-04-02Z'),
  );
  out.serviceSelect = await code(() =>
    db.query('SELECT count(*) FROM public.billing_term_calendars'),
  );
  await db.exec('RESET ROLE');

  const school = async (n) => {
    const s = { tenantId: uuid(n * 10), schoolId: uuid(n * 10 + 1) };
    s.subscriptionId = uuid(n * 10 + 2);
    s.periodId = uuid(n * 10 + 3);
    await db.query(
      `INSERT INTO public.tenants(id,name,type,slug,country_code) VALUES ($1,'T','school',$2,'KE')`,
      [s.tenantId, `storage-${n}`],
    );
    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO public.organizations(id,tenant_id,name,type) VALUES ($1,$2,'S','school')`,
        [s.schoolId, s.tenantId],
      );
      await tx.query(
        `INSERT INTO public.schools(tenant_id,organization_id,name,type,level) VALUES($1,$2,'S','k12','secondary')`,
        [s.tenantId, s.schoolId],
      );
    });
    await db.query(
      `INSERT INTO public.tenant_subscription(id,tenant_id,status) VALUES ($1,$2,'active')`,
      [s.subscriptionId, s.tenantId],
    );
    await db.query(
      'INSERT INTO public.platform_billing_accounts(tenant_id,school_id,subscription_id) VALUES ($1,$2,$3)',
      [s.tenantId, s.schoolId, s.subscriptionId],
    );
    await db.query(
      `INSERT INTO public.platform_billing_quotes(id,tenant_id,school_id,subscription_id,starts_at,ends_at,effect_id,
         country,first_starts_at,plan_version,price_version,region_version,region,price_country,cadence,currency,
         rate_minor,minimum_minor,price_effective_at,tax_status,learner_count,learner_cutoff,learner_source_version,
         learner_evidence_ref,amount_minor)
       VALUES ($1,$2,$3,$4,'2026-01-05Z','2026-04-03Z',gen_random_uuid(),'KE','2026-01-05Z','p','v','r','KENYA','KE','term','KES',
         1,1,'2025-12-01Z','undetermined',1,'2026-01-05Z','s','e',1)`,
      [s.periodId, s.tenantId, s.schoolId, s.subscriptionId],
    );
    return s;
  };
  const charge = (s, merchant, ref) =>
    code(() =>
      db.query(
        `INSERT INTO public.platform_billing_quote_charges
         (tenant_id,school_id,quote_id,provider,merchant_account_id,provider_ref,evidence_ref,amount_minor,currency)
         VALUES ($1,$2,$3,'mpesa',$4,$5,'e',1,'KES')`,
        [s.tenantId, s.schoolId, s.periodId, merchant, ref],
      ),
    );
  const a = await school(1);
  const b = await school(2);
  out.first = await charge(a, 'm1', 'ref-1');
  out.sameTenant = await charge(a, 'm1', 'ref-1');
  out.otherTenant = await charge(b, 'm1', 'ref-1');
  out.otherMerchant = await charge(b, 'm2', 'ref-1');

  const approve = async (kind, table, n, effective, payload) => {
    const draft = uuid(900 + n);
    const version = uuid(950 + n);
    await db.query(
      `INSERT INTO public.${table}(id,version,effective_at,published_by,payload)
       VALUES ($1,$2,$3,'test',$4::jsonb)`,
      [version, n + 10, effective, JSON.stringify(payload)],
    );
    await db.query(
      `INSERT INTO public.platform_price_drafts(id,kind,effective_at,payload,drafted_by,intent_id)
       VALUES ($1,$2,$3,$4::jsonb,$5,$6)`,
      [draft, kind, effective, JSON.stringify(payload), uuid(1), `d${n}`],
    );
    await db.query(
      `INSERT INTO public.platform_price_approvals(draft_id,drafted_by,approved_by,intent_id,kind,version_id)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [draft, uuid(1), uuid(2), `a${n}`, kind, version],
    );
  };
  const tariff = (unit) =>
    Object.fromEntries(
      ['KENYA', 'AFRICA', 'WORLD'].map((region) => [
        region,
        {
          currency: region === 'KENYA' ? 'KES' : 'USD',
          period: 'term',
          unit_minor: unit,
          minimum_minor: '750000',
          prepaid: true,
          all_modules: true,
          setup_fee_minor: '0',
          sms_pricing: 'at_cost',
        },
      ]),
    );
  const prices = new PriceListBillingPrices(sql);
  out.unapproved = await code(() => prices.at('KE', '2026-12-25T00:00:00.000Z'));
  await approve('price_list', 'platform_price_list_versions', 1, '2027-01-01Z', tariff('10000'));
  await approve('region_map', 'platform_region_map_versions', 2, '2027-01-01Z', { KE: 'KENYA' });
  await approve('price_list', 'platform_price_list_versions', 3, '2027-05-01Z', tariff('12000'));
  out.before = await prices.at('KE', '2027-01-04T00:00:00.000Z');
  out.after = await prices.at('KE', '2027-05-03T00:00:00.000Z');
  out.unpriced = await code(() => prices.at('FR', '2027-05-03T00:00:00.000Z'));
  console.log(`STORAGE ${JSON.stringify(out)}`);
} finally {
  await db.close();
}
