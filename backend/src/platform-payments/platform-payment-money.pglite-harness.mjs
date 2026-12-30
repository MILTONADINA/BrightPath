// Host-only harness: the real platform service, adapters, sandbox initiations,
// journal, quotes and school-finance helpers on an in-process PostgreSQL with
// the whole committed migration chain. Transports and the wrapped provider
// clients are stubs; no network, provider or shared stack.
import { AsyncLocalStorage } from 'node:async_hooks';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

export const require = createRequire(import.meta.url);
const {
  PostgresPlatformPaymentJournal,
} = require('./platform-payment-postgres.ts');
const {
  PostgresPlatformPaymentQuotes,
} = require('./platform-payment-quotes.ts');
const {
  PlatformPaymentJournalLedger,
} = require('./platform-payment-ledger.ts');
const { PlatformPaymentService } = require('./platform-payment.service.ts');
const { MpesaPlatformCallbackIntake } = require('./mpesa-platform-callback.ts');
const {
  PostgresMpesaCallbackStore,
} = require('./mpesa-platform-callback-postgres.ts');
const {
  StripePlatformPaymentAdapter,
} = require('./stripe-platform-payment.adapter.ts');
const {
  StripeSandboxSubscriptionInitiation,
} = require('./stripe-sandbox-subscription.ts');
const {
  MpesaPlatformPaymentAdapter,
} = require('./mpesa-platform-payment.adapter.ts');
const {
  MpesaSandboxSubscriptionInitiation,
} = require('./mpesa-sandbox-subscription.ts');
const {
  reserveSubscriptionCollectionInTransaction,
} = require('../finance/subscription-collection-reservation.helper.ts');
const {
  reconcileStaleSubscriptionPayments,
} = require('../finance/payment-cleanup-subscriptions.helper.ts');
const {
  queryStripeWithConfig,
  queryMpesaWithConfig,
} = require('../finance/payment-provider-query-http.helper.ts');
const axios = require('axios');

/** The stub of the service now calling its provider. */
const calling = new AsyncLocalStorage();
const stubbed = (input) => {
  const stub = calling.getStore();
  if (!stub) throw new Error(`unstubbed provider call: ${input.url}`);
  return stub.request(input);
};
// The subscription helpers call their own clients: stand in for both.
const viaAxios = async (method, url, body, config) => {
  const result = await stubbed({
    method,
    url,
    body,
    headers: config.headers,
    timeoutMs: config.timeout,
  });
  if (result.status !== 200)
    throw Object.assign(new Error('provider refused'), {
      response: { status: result.status, data: result.body },
    });
  return { data: result.body };
};
axios.post = (url, body, config) => viaAxios('POST', url, body, config);
axios.get = (url, config) => viaAxios('GET', url, undefined, config);
globalThis.fetch = async (url, init) => {
  const result = await stubbed({
    method: init.method === 'POST' ? 'POST' : 'GET',
    url: String(url),
    headers: init.headers,
    body: init.body,
  });
  return new Response(JSON.stringify(result.body), { status: result.status });
};
/** Every provider call of one initiation is answered by its own transport. */
const bound = (initiation, transport) => {
  for (const name of ['initiate', 'recover', 'checkout']) {
    const real = initiation[name]?.bind(initiation);
    if (real)
      initiation[name] = (...args) =>
        calling.run(transport, () => real(...args));
  }
  return initiation;
};

// Assembled at run time: no credential-shaped literal is committed.
export const stripeCustody = {
  merchant: 'acct_test1',
  secretKey: ['sk', 'test', 'fixture'].join('_'),
  webhookSecret: ['whsec', 'test'].join('_'),
};
export const mpesaCustody = {
  consumerKey: 'test-key-1',
  consumerSecret: 'test-secret-1',
  passkey: 'test-key-2',
  shortcode: '174379',
  environment: 'sandbox',
  callbackSecret: 's'.repeat(32),
  callbackUrl: `https://callback.example.test/platform-payments/mpesa?s=${'s'.repeat(32)}`,
};

export async function harness() {
  const { db, files, failures } = await replayChain(
    fileURLToPath(new URL('../../../supabase/migrations', import.meta.url)),
  );
  // PGlite is one session: a connection is exclusive until released, so two
  // concurrent writers run as two whole transactions, as the journal's global
  // advisory lock makes them on a server.
  let free = Promise.resolve();
  const pool = {
    query: (sql, values) => db.query(sql, values),
    connect: async () => {
      const before = free;
      let done;
      free = new Promise((resolve) => (done = resolve));
      await before;
      return {
        query: (sql, values) => db.query(sql, values),
        release: () => done(),
      };
    },
  };
  const clock = { at: new Date('2026-12-22T12:00:00Z') };
  const runtime = { mode: 'practice', now: () => clock.at };
  const quotes = new PostgresPlatformPaymentQuotes(pool);
  const journal = new PostgresPlatformPaymentJournal(pool);
  const ledger = new PlatformPaymentJournalLedger(journal, runtime);
  let next = 5000;
  const id = () =>
    `00000000-0000-4000-8000-${String((next += 1)).padStart(12, '0')}`;

  const tenant = async (country = 'GH') => {
    const tenantId = id();
    const schoolId = id();
    await db.query(
      `INSERT INTO public.tenants (id,name,type,slug,country_code) VALUES ($1,'Proof','school',$1::uuid::text,$2)`,
      [tenantId, country],
    );
    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO public.organizations (id,tenant_id,name,type,is_active) VALUES ($1,$2,$1::uuid::text,'school',true)`,
        [schoolId, tenantId],
      );
      await tx.query(
        `INSERT INTO public.schools (id,tenant_id,organization_id,name,country) VALUES ($1,$2,$1,$1::uuid::text,$3)`,
        [schoolId, tenantId, country],
      );
    });
    return { tenantId, schoolId, country };
  };
  /** One open invoice of 100.00 with no reservation yet. */
  const invoice = async (country = 'GH', at) => {
    const owner = at ?? (await tenant(country));
    const invoiceId = id();
    const currency = owner.country === 'KE' ? 'KES' : 'USD';
    await db.query(
      `INSERT INTO public.subscription_invoices
       (id,tenant_id,invoice_number,amount,total_amount,currency,billing_period_start,billing_period_end,due_date,status)
       VALUES ($1,$2,$1::uuid::text,100,100,$3,'2027-01-01','2027-02-01','2027-01-01','pending')`,
      [invoiceId, owner.tenantId, currency],
    );
    return { ...owner, invoiceId, currency };
  };
  const scopeFor = (bill, paymentId, amountMinor = '10000') => ({
    tenantId: bill.tenantId,
    schoolId: bill.schoolId,
    invoiceId: bill.invoiceId,
    paymentId,
    quoteId: `quote-${paymentId}`,
    country: bill.country,
    currency: bill.currency,
    amountMinor,
  });
  /** A reservation the platform may collect, with its published quote. */
  const platform = async (bill, amountMinor = '10000') => {
    const paymentId = await quotes.reserve(bill);
    const scope = scopeFor(bill, paymentId, amountMinor);
    await quotes.publish(scope);
    return scope;
  };
  const seed = async (country = 'GH') => platform(await invoice(country));
  const completed = (scope, amount) =>
    db.query(
      `INSERT INTO public.subscription_payments (id,tenant_id,invoice_id,amount,currency,payment_method,payment_reference,status)
       VALUES ($1,$2,$3,$4,$5,'bank_transfer',$1::uuid::text,'completed')`,
      [id(), scope.tenantId, scope.invoiceId, amount, scope.currency],
    );
  const kinds = async (scope) =>
    (
      await db.query(
        `SELECT entry FROM public.platform_payment_journal WHERE tenant_id=$1 AND school_id=$2 AND payment_id=$3 ORDER BY sequence`,
        [scope.tenantId, scope.schoolId, scope.paymentId],
      )
    ).rows.map((row) =>
      row.entry.kind === 'released'
        ? `released:${row.entry.reason}`
        : row.entry.kind,
    );
  const row = async (scope) =>
    (
      await db.query(
        `SELECT status, payment_reference FROM public.subscription_payments WHERE tenant_id=$1 AND id=$2`,
        [scope.tenantId, scope.paymentId],
      )
    ).rows[0];

  const prismaFor = (x) => ({
    $queryRaw: async (query) => (await x.query(query.text, query.values)).rows,
    subscription_payments: {
      findMany: async ({ where }) =>
        (
          await x.query(
            `SELECT id,tenant_id,invoice_id,amount::text,currency,payment_method,payment_reference
             FROM public.subscription_payments WHERE status='pending' AND created_at < $1 AND id <> ALL($2::uuid[])`,
            [where.created_at.lt, where.id?.notIn ?? []],
          )
        ).rows,
      updateMany: async ({ where, data }) => {
        const set = Object.keys(data);
        const match = Object.keys(where);
        const result = await x.query(
          `UPDATE public.subscription_payments SET ${set.map((n, i) => `${n}=$${i + 1}`).join(',')}
           WHERE ${match.map((n, i) => `${n}=$${set.length + i + 1}`).join(' AND ')}`,
          [...set.map((n) => data[n]), ...match.map((n) => where[n])],
        );
        return { count: result.affectedRows };
      },
    },
  });
  /**
   * The fee settlement's own writes are raw SQL and run for real. Its few ORM
   * reads are answered here: one row by its scalar filters, and a list or sum
   * only for a table that is really empty, so nothing is invented.
   */
  const feeClient = (x) => {
    const empty = async (table) => {
      const found = await x.query(`SELECT 1 FROM public."${table}" LIMIT 1`);
      if (found.rows.length) throw new Error(`unmodelled read of ${table}`);
    };
    const model = (table) => ({
      findFirst: async ({ where }) => {
        const keys = Object.keys(where).filter(
          (key) => where[key] === null || typeof where[key] !== 'object',
        );
        const clause = keys.map((key, i) =>
          where[key] === null ? `${key} IS NULL` : `${key}=$${i + 1}`,
        );
        const rows = await x.query(
          `SELECT * FROM public."${table}" WHERE ${clause.join(' AND ') || 'true'} LIMIT 1`,
          keys.filter((key) => where[key] !== null).map((key) => where[key]),
        );
        return rows.rows[0] ?? null;
      },
      findMany: async () => (await empty(table), []),
      groupBy: async () => (await empty(table), []),
      aggregate: async () => (await empty(table), { _sum: {}, _count: 0 }),
      create: async ({ data }) => {
        const keys = Object.keys(data);
        await x.query(
          `INSERT INTO public."${table}" (${keys.join(',')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(',')})`,
          keys.map((key) => data[key]),
        );
        return data;
      },
    });
    const raw = prismaFor(x);
    return new Proxy(raw, {
      get: (target, name) =>
        name === '$queryRaw' || name === 'then' ? target[name] : model(name),
    });
  };
  const prisma = {
    ...prismaFor(db),
    $transaction: (body) => db.transaction((tx) => body(prismaFor(tx))),
  };
  /** The existing school-finance reservation helper, on the same database. */
  const financeReserve = (scope, provider) =>
    db.transaction((tx) =>
      reserveSubscriptionCollectionInTransaction(
        prismaFor(tx),
        { tenant_id: scope.tenantId, invoice_id: scope.invoiceId },
        provider,
      ),
    );

  const intents = new Map();
  const keys = new Map();
  let serial = 0;
  function stripeStub(over = {}) {
    const stub = {
      posts: 0,
      accountReads: 0,
      failAccountAt: 0,
      losePost: false,
      reject: null,
      reference: null,
      beforeAccount: null,
      ...over,
      async request(input) {
        if (input.url.endsWith('/account')) {
          stub.accountReads += 1;
          await stub.beforeAccount?.(stub.accountReads);
          if (stub.accountReads === stub.failAccountAt)
            throw new Error('account read lost');
          return { status: 200, body: { id: stripeCustody.merchant } };
        }
        if (input.method === 'POST') {
          stub.posts += 1;
          if (stub.reject) return stub.reject;
          const key = input.headers['Idempotency-Key'];
          const prior = keys.get(key);
          if (prior && prior.body !== input.body)
            return {
              status: 400,
              body: { error: { type: 'idempotency_error' } },
            };
          let intent = prior?.intent;
          if (!intent) {
            const form = new URLSearchParams(input.body);
            serial += 1;
            intent = {
              id: stub.reference ?? `pi_proof${serial}`,
              amount: Number(form.get('amount')),
              amount_received: 0,
              currency: form.get('currency'),
              livemode: false,
              status: 'requires_payment_method',
              client_secret: `cs_${serial}`,
              metadata: {
                tenant_id: form.get('metadata[tenant_id]'),
                invoice_id: form.get('metadata[invoice_id]'),
                subscription_payment_id: form.get(
                  'metadata[subscription_payment_id]',
                ),
              },
            };
            keys.set(key, { body: input.body, intent });
            intents.set(intent.id, intent);
          }
          if (stub.losePost) throw new Error('reply lost');
          return { status: 200, body: intent };
        }
        const found = intents.get(input.url.split('/').pop());
        return found ? { status: 200, body: found } : { status: 404, body: {} };
      },
    };
    return stub;
  }
  const stripeService = (transport, settlement) => {
    const initiation = bound(
      new StripeSandboxSubscriptionInitiation(
        runtime,
        stripeCustody,
        ['pk', 'test', 'fixture'].join('_'),
        quotes,
        journal,
        transport,
      ),
      transport,
    );
    const adapter = new StripePlatformPaymentAdapter(
      runtime,
      stripeCustody,
      initiation,
      transport,
    );
    return {
      initiation,
      service: new PlatformPaymentService(
        runtime,
        [adapter],
        quotes,
        ledger,
        undefined,
        settlement,
      ),
    };
  };
  function mpesaStub(over = {}) {
    const stub = {
      stk: 0,
      oauthStatus: 200,
      stkReply: null,
      loseStk: false,
      queryCode: '0',
      ...over,
      async request(input) {
        if (input.method === 'GET')
          return { status: stub.oauthStatus, body: { access_token: 'tok' } };
        if (input.url.endsWith('/processrequest')) {
          stub.stk += 1;
          stub.shortcode = JSON.parse(input.body).BusinessShortCode;
          stub.callbackUrl = JSON.parse(input.body).CallBackURL;
          if (stub.loseStk) throw new Error('reply lost');
          if (stub.stkReply) return stub.stkReply;
          serial += 1;
          return {
            status: 200,
            body: {
              ResponseCode: '0',
              ResponseDescription: 'ok',
              MerchantRequestID: `m-${serial}`,
              CheckoutRequestID: `ck-${serial}`,
              CustomerMessage: 'Pending',
            },
          };
        }
        const sent = JSON.parse(input.body);
        return {
          status: 200,
          body: {
            CheckoutRequestID: sent.CheckoutRequestID,
            MerchantRequestID: sent.CheckoutRequestID.replace('ck-', 'm-'),
            ResponseCode: '0',
            ResultCode: stub.queryCode,
          },
        };
      },
    };
    return stub;
  }
  const mpesaService = (transport, settlement) => {
    const initiation = bound(
      new MpesaSandboxSubscriptionInitiation(
        runtime,
        mpesaCustody,
        quotes,
        journal,
      ),
      transport,
    );
    const adapter = new MpesaPlatformPaymentAdapter(
      runtime,
      mpesaCustody,
      initiation,
      transport,
    );
    const callbacks = new MpesaPlatformCallbackIntake(
      runtime,
      adapter,
      ledger,
      new PostgresMpesaCallbackStore(pool),
    );
    return new PlatformPaymentService(
      runtime,
      [adapter],
      quotes,
      ledger,
      callbacks,
      settlement,
    );
  };

  /** The real ten-minute cleanup with the real status queries, stubbed fetch. */
  const cleanup = async () => {
    const errors = [];
    const real = globalThis.fetch;
    globalThis.fetch = async (url) => {
      const found = intents.get(
        decodeURIComponent(String(url).split('/').pop()),
      );
      return String(url).includes('api.stripe.com')
        ? { ok: !!found, json: async () => found ?? {} }
        : {
            ok: true,
            json: async () =>
              String(url).includes('oauth')
                ? { access_token: 'a' }
                : { ResultCode: '1032' },
          };
    };
    try {
      await reconcileStaleSubscriptionPayments(
        prisma,
        {
          queryProviderStatus: (method, reference) =>
            method === 'card'
              ? queryStripeWithConfig(
                  reference,
                  { secret_key: stripeCustody.secretKey },
                  'platform',
                )
              : queryMpesaWithConfig(reference, {
                  consumer_key: 'test-key-1',
                  consumer_secret: 'test-secret-1',
                  business_shortcode: '174379',
                  passkey: 'test-key-2',
                }),
        },
        { error: (message) => errors.push(message) },
        new Date('2100-01-01'),
      );
    } finally {
      globalThis.fetch = real;
    }
    return errors;
  };

  const report = { migrations: files.length, failures, sections: {} };
  const section = async (name, body) => {
    try {
      // A section never inherits another section's open reservations.
      await db.query(
        `UPDATE public.subscription_payments SET status='failed' WHERE status='pending'`,
      );
      clock.at = new Date('2026-12-22T12:00:00Z');
      await body();
      report.sections[name] = 'ok';
    } catch (error) {
      report.sections[name] = String(error.message)
        .split('\n')
        .slice(0, 6)
        .join(' | ');
    }
  };
  return {
    db,
    clock,
    runtime,
    quotes,
    journal,
    ledger,
    report,
    section,
    tenant,
    invoice,
    platform,
    scopeFor,
    seed,
    completed,
    kinds,
    row,
    financeReserve,
    feeClient,
    prisma,
    intents,
    stripeStub,
    stripeService,
    mpesaStub,
    mpesaService,
    cleanup,
    through: (transport, call) => calling.run(transport, call),
  };
}
