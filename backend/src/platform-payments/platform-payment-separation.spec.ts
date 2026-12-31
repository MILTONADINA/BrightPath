// INV-VERIFY-024-CLASS: Enumerates every production source and asserts no import or write crosses the school-fee and platform-payment boundary.
import { readFileSync, readdirSync } from 'node:fs';
import { join, posix, relative, sep } from 'node:path';
import { boundaryCrossings } from './platform-payment-census.spec-helper';
import type {
  PlatformPaymentExpected,
  PlatformPaymentProvider,
  PlatformPaymentQuotePort,
  PlatformPaymentRuntime,
  PlatformPaymentTransport,
} from './platform-payment-contract';
import type { PlatformPaymentJournalEntry } from './platform-payment-ledger';

describe('P8-72 school fee collection and platform payments import census', () => {
  const root = join(__dirname, '..');
  const sources = new Map(
    (readdirSync(root, { recursive: true }) as string[])
      .filter(
        (file) =>
          file.endsWith('.ts') &&
          !/\.(spec|test|spec-helper|d)\.ts$/.test(file),
      )
      .map((file) => [
        relative(root, join(root, file)).split('\\').join(posix.sep),
        readFileSync(join(root, file), 'utf8'),
      ]),
  );

  it('P8-72 INV-MONEY-271 neither side imports the other side writers', () => {
    const census = boundaryCrossings(sources);
    expect(census.feeWriters).toEqual(
      expect.arrayContaining([
        'finance/mobile-money-settlement.queries.ts',
        'finance/manual-payment-create.helper.ts',
        'financial/financial-mpesa-initiation.helper.ts',
      ]),
    );
    expect(census.platformFiles.length).toBeGreaterThanOrEqual(10);
    expect(census.crossings).toEqual([]);
  });

  it('AC6 keeps the settlement binding outside the platform folder and out of the fee writers', () => {
    const census = boundaryCrossings(sources);
    const bound = [...sources.keys()].filter((file) =>
      file.startsWith('platform-payment-settlement/'),
    );
    expect(bound.length).toBeGreaterThanOrEqual(3);
    for (const file of bound) expect(census.feeWriters).not.toContain(file);
    expect(census.platformFiles).not.toEqual(expect.arrayContaining(bound));
  });

  it.each([
    [
      'a platform file importing a fee writer',
      'platform-payments/planted.ts',
      "import { x } from '../finance/manual-payment-create.helper';",
    ],
    [
      'a platform file reaching a fee writer through another file',
      'platform-payments/planted.ts',
      "import { x } from '../finance/subscription-planted';",
    ],
    [
      'a fee writer importing the platform path',
      'finance/planted-fee-writer.ts',
      "import { x } from '../platform-payments/platform-payment-helper';\nprisma.payments.create({});",
    ],
    ...(
      [
        [
          'a dynamic import',
          "export const x = () => import('../finance/manual-payment-create.helper');",
        ],
        [
          'a require',
          "const x = require('../finance/manual-payment-create.helper');",
        ],
        [
          'an import-equals require',
          "import x = require('../finance/manual-payment-create.helper');",
        ],
        [
          'a src/ path',
          "import { x } from 'src/finance/manual-payment-create.helper';",
        ],
        [
          'a bracketed delegate',
          "export const x = (tx) => tx['payments'].create({});",
        ],
        [
          'createManyAndReturn',
          'export const x = (tx) => tx.payments.createManyAndReturn({});',
        ],
        [
          'lower-case SQL',
          "export const x = 'insert into payments (id) values ($1)';",
        ],
        [
          'quoted SQL',
          'export const x = \'UPDATE "public"."payments" SET status = 1\';',
        ],
        [
          'the fee structures table',
          'export const x = (tx) => tx.fee_structures.update({});',
        ],
        [
          'the M-Pesa fee table',
          "export const x = 'DELETE FROM public.mpesa_transactions';",
        ],
      ] as const
    ).map(([name, source]) => [
      `a platform file with ${name}`,
      'platform-payments/planted.ts',
      source,
    ]),
    [
      'a platform file importing the settlement binding',
      'platform-payments/planted.ts',
      "import { PlatformPaymentSettlementBinding } from '../platform-payment-settlement/platform-payment-settlement.binding';\nexport const x = PlatformPaymentSettlementBinding;",
    ],
    [
      'a fee writer loading the platform path lazily',
      'finance/planted-fee-writer.ts',
      "export const x = (tx) => tx.payments.create({}) && import('../platform-payments/platform-payment-helper');",
    ],
  ])('P8-72 INV-MONEY-271 the census refuses %s', (_, file, source) => {
    const planted = new Map(sources)
      .set(
        'finance/subscription-planted.ts',
        "export * from './manual-payment-create.helper';",
      )
      .set(file, source);
    expect(boundaryCrossings(planted).crossings).not.toEqual([]);
  });
});

/** Test-only loads in the current registry: what a module pulls in is visible. */
const built = <T = Record<string, unknown>>(path: string) =>
  jest.requireActual<T>(path);

const SOURCE_ROOT = join(__dirname, '..') + sep;
const FEE_STORAGE =
  /payment_gateway_configs|public\.payments\b|public\.invoices\b/;
const FEE_SERVICES = [
  '../finance/finance-gateway-stripe.service',
  '../finance/finance-gateway-payments.service',
  '../financial/financial-mpesa.service',
];

/** What the named modules require themselves, and all that comes with it. */
function loadedBy(paths: readonly string[]) {
  jest.resetModules();
  paths.forEach((path) => built(path));
  return {
    loaded: Object.keys(require.cache),
    direct: paths.flatMap((path) =>
      require.cache[require.resolve(path)]!.children.map(
        (child) => child.filename,
      ),
    ),
  };
}

const inSource = (file: string) =>
  relative(SOURCE_ROOT, file).split(sep).join(posix.sep);

/**
 * Loads that belong to fee collection or read ambient configuration. A direct
 * import from finance/ may only be a subscription one.
 */
const feeSide = ({ loaded, direct }: ReturnType<typeof loadedBy>) => [
  ...loaded.filter((file) =>
    file.includes('node_modules')
      ? /@nestjs[\\/+]config/.test(file)
      : /finance-collection|financial\/|gateway|fee-/.test(inSource(file)),
  ),
  ...direct.filter(
    (file) =>
      !file.includes('node_modules') &&
      /^finance\/(?!subscription-)/.test(inSource(file)),
  ),
];

/** Run-time export names, or exported objects, that both sides expose. */
function sharedExports(
  platform: readonly object[],
  fee: readonly object[],
): string[] {
  const theirs = fee.flatMap((module) => Object.entries(module));
  const isObject = (value: unknown) =>
    typeof value === 'function' || (typeof value === 'object' && !!value);
  return platform
    .flatMap((module) => Object.entries(module))
    .filter(([name, value]) =>
      theirs.some(
        ([theirName, theirValue]) =>
          name === theirName || (isObject(value) && value === theirValue),
      ),
    )
    .map(([name]) => name);
}

/** Every `process.env` access made by code outside `node_modules` and Node. */
async function environmentReads(work: () => unknown) {
  const real = process.env;
  const reads: string[] = [];
  const note = (trap: (...args: never[]) => unknown, key: PropertyKey) => {
    const holder: { stack?: string } = {};
    Error.captureStackTrace(holder, trap);
    const reader = holder.stack?.split('\n')[1] ?? '';
    if (reader.includes(SOURCE_ROOT) && !reader.includes('node_modules'))
      reads.push(`${String(key)} ${reader.trim()}`);
  };
  const handler: ProxyHandler<NodeJS.ProcessEnv> = {
    get(target, key) {
      note(handler.get!, key);
      return Reflect.get(target, key) as unknown;
    },
    has(target, key) {
      note(handler.has!, key);
      return Reflect.has(target, key);
    },
    ownKeys(target) {
      note(handler.ownKeys!, '*');
      return Reflect.ownKeys(target);
    },
    getOwnPropertyDescriptor(target, key) {
      note(handler.getOwnPropertyDescriptor!, key);
      return Reflect.getOwnPropertyDescriptor(target, key);
    },
  };
  process.env = new Proxy(real, handler);
  try {
    await work();
  } finally {
    process.env = real;
  }
  return reads;
}

type Sent = Parameters<PlatformPaymentTransport['request']>[0];
type Fault = (input: Sent) => { status: number; body: unknown } | 'lost' | null;

/** The code a refused step answers with. */
const code = (step: Promise<unknown>) =>
  step.then(
    () => 'answered',
    (error: { code?: string }) => error.code,
  );

/**
 * Both providers end to end: quote, claim, send, callback and query, then the
 * hold, release, recovery and operator paths. The network is replaced, so
 * returns what would have gone out.
 */
async function runPaymentPaths() {
  jest.resetModules();
  const kit = built<typeof import('./platform-payment.spec-helper')>(
    './platform-payment.spec-helper',
  );
  const { PlatformPaymentService } = built<
    typeof import('./platform-payment.service')
  >('./platform-payment.service');
  const { PlatformPaymentJournalLedger } = built<
    typeof import('./platform-payment-ledger')
  >('./platform-payment-ledger');
  const { PlatformPaymentHttpTransport } = built<
    typeof import('./platform-payment-transport')
  >('./platform-payment-transport');
  const { StripePlatformPaymentAdapter } = built<
    typeof import('./stripe-platform-payment.adapter')
  >('./stripe-platform-payment.adapter');
  const { StripeSandboxSubscriptionInitiation } = built<
    typeof import('./stripe-sandbox-subscription')
  >('./stripe-sandbox-subscription');
  const { MpesaPlatformPaymentAdapter } = built<
    typeof import('./mpesa-platform-payment.adapter')
  >('./mpesa-platform-payment.adapter');
  const { MpesaSandboxSubscriptionInitiation } = built<
    typeof import('./mpesa-sandbox-subscription')
  >('./mpesa-sandbox-subscription');
  const { MpesaPlatformCallbackIntake } = built<
    typeof import('./mpesa-platform-callback')
  >('./mpesa-platform-callback');

  const stripe = new kit.StripeSimulator();
  stripe.intent = { ...kit.stripeIntent(), client_secret: 'test-secret-1' };
  const mpesa = new kit.MpesaSimulator();
  mpesa.result = {
    ...(mpesa.result as object),
    CustomerMessage: 'Pending',
  };
  const sent: Sent[] = [];
  let fault: Fault = () => null;
  const answer: PlatformPaymentTransport = {
    request: (input) => {
      sent.push(input);
      const failed = fault(input);
      if (failed === 'lost')
        return Promise.reject(new Error('simulated response loss'));
      if (failed) return Promise.resolve(failed);
      return (
        input.url.startsWith('https://api.stripe.com/') ? stripe : mpesa
      ).request(input);
    },
  };
  kit.replaceStripeClient(answer);
  kit.replaceFetch(answer);
  const transport = new PlatformPaymentHttpTransport();
  const { runtime, stripeCustody, mpesaCustody } = kit;

  const host = <P extends PlatformPaymentProvider>(
    expected: PlatformPaymentExpected,
    provider: (
      quotes: PlatformPaymentQuotePort,
      journal: InstanceType<typeof kit.MemoryJournal>,
    ) => P,
    clock: PlatformPaymentRuntime = runtime,
  ) => {
    const journal = new kit.MemoryJournal();
    const ledger = new PlatformPaymentJournalLedger(journal, clock);
    const quotes: PlatformPaymentQuotePort = {
      load: () => Promise.resolve(expected),
      assertOutstanding: () => Promise.resolve(),
    };
    const adapter = provider(quotes, journal);
    const intake =
      adapter instanceof MpesaPlatformPaymentAdapter
        ? new MpesaPlatformCallbackIntake(
            clock,
            adapter,
            ledger,
            new kit.MemoryMpesaCallbacks(journal),
          )
        : undefined;
    const service = new PlatformPaymentService(
      clock,
      [adapter],
      quotes,
      ledger,
      intake,
    );
    return { service, adapter, ledger };
  };

  const cardHost = (clock?: PlatformPaymentRuntime) => {
    let initiation!: InstanceType<typeof StripeSandboxSubscriptionInitiation>;
    const made = host(
      kit.expected,
      (quotes, journal) => {
        initiation = new StripeSandboxSubscriptionInitiation(
          runtime,
          stripeCustody,
          'pk_test_fixture',
          quotes,
          journal,
          transport,
        );
        return new StripePlatformPaymentAdapter(
          runtime,
          stripeCustody,
          initiation,
          transport,
        );
      },
      clock,
    );
    return { ...made, initiation };
  };
  const phoneHost = () =>
    host(
      kit.kenya,
      (quotes, journal) =>
        new MpesaPlatformPaymentAdapter(
          runtime,
          mpesaCustody,
          new MpesaSandboxSubscriptionInitiation(
            runtime,
            mpesaCustody,
            quotes,
            journal,
          ),
          transport,
        ),
    );
  const number = '+254712345678';

  const card = cardHost();
  await card.service.collect(kit.expected, 'stripe');
  const event = kit.stripeEvent();
  await card.service.callback('stripe', event, kit.signed(event));
  const cardPaid = await card.service.reconcile(kit.expected, 'stripe');

  const phone = phoneHost();
  await phone.service.collect(kit.kenya, 'mpesa', number);
  const prompt = mpesa.calls.find((call) =>
    call.url.endsWith('processrequest'),
  );
  const { CallBackURL } = JSON.parse(prompt!.body!) as { CallBackURL: string };
  await phone.service.callback(
    'mpesa',
    kit.mpesaCallback(),
    mpesaCustody.callbackSecret,
    new URL(CallBackURL).searchParams.get('correlation')!,
  );
  const phonePaid = await phone.service.reconcile(kit.kenya, 'mpesa');

  const outcomes: Record<string, unknown> = {};
  const isCreate = (input: Sent) =>
    input.method === 'POST' && input.url.endsWith('/payment_intents');
  const isPrompt = (input: Sent) => input.url.endsWith('processrequest');

  // A lost create reply holds the claim; reconcile recovers it unbound.
  const lost = cardHost();
  fault = (input) => (isCreate(input) ? 'lost' : null);
  outcomes.cardHeld = await code(lost.service.collect(kit.expected, 'stripe'));
  fault = () => null;
  const recovered = await lost.service.reconcile(kit.expected, 'stripe');
  outcomes.cardRecovered = recovered.binding?.providerRef;
  outcomes.cardCheckout = (
    await lost.initiation.checkout(kit.expected)
  ).payment_intent_id;

  // A bind that fails after the send holds the claim too.
  const unbound = cardHost();
  jest
    .spyOn(unbound.ledger, 'bind')
    .mockRejectedValueOnce(new Error('store lost'));
  outcomes.cardBindHeld = await code(
    unbound.service.collect(kit.expected, 'stripe'),
  );

  // A definitive refusal releases; a signed success for it is held.
  const refused = cardHost();
  fault = (input) =>
    isCreate(input)
      ? { status: 400, body: { error: { type: 'invalid_request_error' } } }
      : null;
  outcomes.cardRefused = await code(
    refused.service.collect(kit.expected, 'stripe'),
  );
  fault = () => null;
  outcomes.cardLateSuccess = (
    await refused.service.callback('stripe', event, kit.signed(event))
  ).status;

  const phoneFailure = async (failure: Fault) => {
    fault = failure;
    const result = await code(
      phoneHost().service.collect(kit.kenya, 'mpesa', number),
    );
    fault = () => null;
    return result;
  };
  outcomes.phoneHeld = await phoneFailure((input) =>
    isPrompt(input) ? 'lost' : null,
  );
  outcomes.phoneRefused = await phoneFailure((input) =>
    isPrompt(input)
      ? {
          status: 200,
          body: { ResponseCode: '1', ResponseDescription: 'Refused' },
        }
      : null,
  );
  outcomes.phoneUnsent = await phoneFailure((input) =>
    input.url.includes('/oauth/') ? 'lost' : null,
  );

  // Claimed and never sent: released once the claim is no longer in flight.
  const clock = { ...runtime };
  const stale = cardHost(clock);
  await stale.ledger.reserve(kit.expected, 'stripe', stripeCustody.merchant);
  await stale.ledger.claim(kit.expected);
  clock.now = () => new Date(runtime.now().getTime() + 60_000);
  outcomes.neverDispatched = (
    await stale.service.reconcile(kit.expected, 'stripe')
  ).released;

  const operator = { actorId: 'operator-1', evidence: 'provider shows none' };
  // A bound prompt with no final answer is queried before it is retired.
  const stuck = phoneHost();
  await stuck.service.collect(kit.kenya, 'mpesa', number);
  mpesa.result = { ...(mpesa.result as object), ResultCode: '1037' };
  outcomes.retired = (
    await stuck.service.retireStranded(kit.kenya, 'mpesa', operator)
  ).released;
  outcomes.cancelled = (
    await cardHost().service.cancelReservation(kit.expected, 'stripe', operator)
  ).released;

  return {
    statuses: [cardPaid.status, phonePaid.status],
    outcomes,
    sent,
    unconfigured: [
      new StripePlatformPaymentAdapter(
        runtime,
        null,
        kit.stripeInitiation,
        transport,
      ),
      new MpesaPlatformPaymentAdapter(
        runtime,
        null,
        kit.mpesaInitiation,
        transport,
      ),
    ],
  };
}

/** Every statement the three PostgreSQL bindings can send, on a recording pool. */
async function storeStatements() {
  const { PostgresPlatformPaymentJournal } = built<
    typeof import('./platform-payment-postgres')
  >('./platform-payment-postgres');
  const { PostgresPlatformPaymentQuotes } = built<
    typeof import('./platform-payment-quotes')
  >('./platform-payment-quotes');
  const { PostgresMpesaCallbackStore } = built<
    typeof import('./mpesa-platform-callback-postgres')
  >('./mpesa-platform-callback-postgres');
  const sent: string[] = [];
  const scope = { tenantId: 't', schoolId: 's', paymentId: 'p' };
  const reserved = {
    ...scope,
    invoiceId: 'i',
    quoteId: 'quote-1',
    country: 'KE',
    currency: 'KES' as const,
    amountMinor: '100',
  };
  // The made-up history is empty; the made-up quote matches the reservation.
  const answers = (sql: string): unknown[] => {
    if (sql.startsWith('SELECT j.*')) return [];
    if (sql.startsWith('SELECT payment_id, tenant_id'))
      return [
        {
          payment_id: scope.paymentId,
          tenant_id: scope.tenantId,
          school_id: scope.schoolId,
          invoice_id: reserved.invoiceId,
          quote_id: reserved.quoteId,
          country: reserved.country,
          currency: reserved.currency,
          amount_minor: reserved.amountMinor,
        },
      ];
    return [{ covered: true, id: 'reserved-id' }];
  };
  const query = (sql: string) => {
    sent.push(sql);
    return Promise.resolve({
      rows: answers(sql) as Record<string, unknown>[],
    });
  };
  const pool = {
    query,
    connect: () => Promise.resolve({ query, release: () => undefined }),
  };
  const journal = new PostgresPlatformPaymentJournal(pool);
  const quotes = new PostgresPlatformPaymentQuotes(pool);
  const callbacks = new PostgresMpesaCallbackStore(pool);
  const entry = {
    kind: 'reserved',
    record: { expected: reserved, provider: 'mpesa', merchant: '174379' },
  } as PlatformPaymentJournalEntry;
  // The made-up rows fail some checks after the statement has been sent.
  await Promise.allSettled([
    journal.transact(scope, () => ({ entries: [entry], value: null })),
    journal.locate('mpesa', '174379', {
      providerRef: 'r',
      merchantRequestId: 'm',
    }),
    journal.locateReleased('mpesa', '174379', scope),
    quotes.publish({
      ...scope,
      invoiceId: '44444444-4444-4444-8444-444444444444',
      quoteId: 'quote-1',
      country: 'KE',
      currency: 'KES',
      amountMinor: '100',
    }),
    quotes.reserve({ ...scope, invoiceId: 'i' }),
    quotes.find(scope),
    quotes.assertOutstanding(scope),
    quotes.load(scope),
    callbacks.locate('174379', 'digest'),
    callbacks.record({
      scope,
      merchant: '174379',
      correlationDigest: 'c',
      bodyDigest: 'b',
      disposition: 'received',
      at: '2026-12-22T09:00:00Z',
    }),
  ]);
  return sent;
}

/**
 * What the built adapter loads, exposes and reaches when it runs. TypeScript
 * erases type-only imports and exports, so those are out of reach here.
 * This does not certify the legacy services' storage.
 */
describe('platform adapter versus school-fee domain boundary', () => {
  const production = readdirSync(__dirname)
    .filter(
      (file) =>
        file.endsWith('.ts') &&
        !file.endsWith('.spec.ts') &&
        !file.endsWith('.test.ts') &&
        !file.endsWith('.spec-helper.ts'),
    )
    .map((file) => `./${file}`);

  afterEach(() => jest.restoreAllMocks());

  it('loads no fee module and no configuration service', () => {
    expect(production.length).toBeGreaterThanOrEqual(6);
    const modules = loadedBy(production);
    expect(modules.direct).toContain(
      join(SOURCE_ROOT, 'finance/subscription-mpesa-provider.helper.ts'),
    );
    expect(feeSide(modules)).toEqual([]);
  });

  it('exposes no domain symbol that the school-fee services expose', () => {
    jest.resetModules();
    const platform = production.map((path) => built(path));
    const fee = FEE_SERVICES.map((path) => built(path));
    expect(fee.flatMap((module) => Object.keys(module))).toEqual(
      expect.arrayContaining([
        'FinanceGatewayStripeService',
        'FinanceGatewayPaymentsService',
        'FinancialMpesaService',
      ]),
    );
    expect(platform.flatMap((module) => Object.keys(module))).toContain(
      'PlatformPaymentService',
    );
    expect(sharedExports(platform, fee)).toEqual([]);
  });

  it('reads no ambient credential while it loads and takes payments', async () => {
    const canary = 'ambient-canary';
    jest.replaceProperty(process, 'env', {
      ...process.env,
      STRIPE_SECRET_KEY: canary,
      STRIPE_WEBHOOK_SECRET: canary,
      MPESA_CONSUMER_KEY: canary,
      MPESA_CONSUMER_SECRET: canary,
      MPESA_PASSKEY: canary,
      MPESA_SHORTCODE: canary,
      MPESA_WEBHOOK_SECRET: canary,
    });
    let run!: Awaited<ReturnType<typeof runPaymentPaths>>;
    const reads = await environmentReads(async () => {
      loadedBy(production);
      run = await runPaymentPaths();
      for (const adapter of run.unconfigured)
        expect(() => adapter.assertConfigured()).toThrow(
          'PROVIDER_NOT_CONFIGURED',
        );
    });
    expect(run.statuses).toEqual(['paid', 'paid']);
    expect(run.outcomes).toEqual({
      cardHeld: 'PROVIDER_OUTCOME_UNKNOWN',
      cardBindHeld: 'PROVIDER_OUTCOME_UNKNOWN',
      cardRecovered: 'pi_test1',
      cardCheckout: 'pi_test1',
      cardRefused: 'PROVIDER_REQUEST_REJECTED',
      cardLateSuccess: 'quarantined',
      phoneHeld: 'PROVIDER_OUTCOME_UNKNOWN',
      phoneRefused: 'PROVIDER_REQUEST_REJECTED',
      phoneUnsent: 'PROVIDER_REQUEST_NOT_SENT',
      neverDispatched: 'never_dispatched',
      retired: 'operator_no_intent',
      cancelled: 'cancelled',
    });
    expect(run.sent.length).toBeGreaterThanOrEqual(6);
    expect(JSON.stringify(run.sent)).not.toContain(canary);
    expect(reads).toEqual([]);
  });

  it('sends its stores no SQL that names a school-fee table', async () => {
    const statements = await storeStatements();
    expect(statements.join('\n')).toEqual(
      expect.stringMatching(/platform_payment_callback_receipts/),
    );
    expect(statements.join('\n')).toEqual(
      expect.stringMatching(/INSERT INTO public\.platform_payment_journal/),
    );
    expect(statements.filter((sql) => FEE_STORAGE.test(sql))).toEqual([]);
  });

  // Real modules stand in for an adapter that had gained the dependency.
  it('catches a planted fee import, whether indirect or direct', () => {
    expect(feeSide(loadedBy([FEE_SERVICES[0]]))).not.toEqual([]);
    expect(
      feeSide(loadedBy(['../common/provider-egress-deadline.helper'])),
    ).toEqual([join(SOURCE_ROOT, 'finance/provider-egress.helper.ts')]);
  });

  it('catches a planted shared symbol, by name or under another name', () => {
    const fee = FEE_SERVICES.map((path) => built(path));
    const theirs = fee[0].FinanceGatewayStripeService;
    expect(
      sharedExports([{ FinanceGatewayStripeService: class {} }], fee),
    ).toEqual(['FinanceGatewayStripeService']);
    expect(sharedExports([{ Renamed: theirs }], fee)).toEqual(['Renamed']);
  });

  it('catches a planted ambient credential read', async () => {
    const { configuredCronSecret } = built<
      typeof import('../common/cron-authentication-health.helper')
    >('../common/cron-authentication-health.helper');
    const reads = await environmentReads(() => configuredCronSecret());
    expect(reads).toEqual([
      expect.stringMatching(
        /^CRON_SECRET .*cron-authentication-health\.helper\.ts/,
      ),
    ]);
  });
});
