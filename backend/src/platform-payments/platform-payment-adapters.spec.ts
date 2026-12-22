import { StripePlatformPaymentAdapter } from './stripe-platform-payment.adapter';
import { MpesaPlatformPaymentAdapter } from './mpesa-platform-payment.adapter';
import {
  confirmation,
  expected,
  kenya,
  mpesaBinding,
  mpesaCallback,
  mpesaConfirmation,
  mpesaCustody,
  mpesaInitiation,
  MpesaSimulator,
  runtime,
  signed,
  stripeCustody,
  stripeEvent,
  stripeInitiation,
  stripeIntent,
  StripeSimulator,
} from './platform-payment.spec-helper';
import {
  equal,
  object,
  parseCallback,
  text,
  validateExpected,
} from './platform-payment-helper';

function stripe(transport = new StripeSimulator()) {
  return new StripePlatformPaymentAdapter(
    runtime,
    stripeCustody,
    stripeInitiation,
    transport,
  );
}
function mpesa(transport = new MpesaSimulator()) {
  return new MpesaPlatformPaymentAdapter(
    runtime,
    mpesaCustody,
    mpesaInitiation,
    transport,
    mpesaConfirmation,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(stripeInitiation.assertSandbox).mockReturnValue(true);
  jest.mocked(mpesaInitiation.assertSandbox).mockReturnValue(true);
  jest.mocked(mpesaConfirmation.read).mockResolvedValue(confirmation());
});
afterEach(() => jest.restoreAllMocks());

describe('Stripe sandbox adapter, raw signature and authoritative reads', () => {
  it.each(['create', 'callback', 'reconcile'] as const)(
    'refuses %s without custody before I/O',
    async (entry) => {
      const transport = new StripeSimulator();
      const adapter = new StripePlatformPaymentAdapter(
        runtime,
        null,
        stripeInitiation,
        transport,
      );
      const run = () =>
        entry === 'create'
          ? adapter.create(expected)
          : entry === 'callback'
            ? adapter.callback(stripeEvent(), signed(stripeEvent()))
            : adapter.reconcile(expected, {
                providerRef: 'pi_test1',
                merchantRequestId: '',
              });
      await expect(Promise.resolve().then(run)).rejects.toThrow(
        'PROVIDER_NOT_CONFIGURED',
      );
      expect(transport.calls).toEqual([]);
      expect(stripeInitiation.initiate).not.toHaveBeenCalled();
    },
  );
  it.each([
    { ...stripeCustody, secretKey: ['sk', 'live', 'fixture'].join('_') },
    { ...stripeCustody, webhookSecret: '' },
    { ...stripeCustody, merchant: '' },
  ])('rejects live or incomplete configuration', (custody) => {
    expect(() =>
      new StripePlatformPaymentAdapter(
        runtime,
        custody,
        stripeInitiation,
        new StripeSimulator(),
      ).assertConfigured(),
    ).toThrow('PROVIDER_NOT_CONFIGURED');
  });
  it('never admits a release runtime', () => {
    expect(() =>
      new StripePlatformPaymentAdapter(
        { ...runtime, mode: 'release' },
        stripeCustody,
        stripeInitiation,
        new StripeSimulator(),
      ).assertConfigured(),
    ).toThrow('PROVIDER_NOT_CONFIGURED');
  });
  it('delegates the exact tenant/invoice to the existing subscription initiation service', async () => {
    const transport = new StripeSimulator();
    await expect(stripe(transport).create(expected)).resolves.toEqual({
      providerRef: 'pi_test1',
      merchantRequestId: '',
    });
    expect(stripeInitiation.initiate).toHaveBeenCalledWith(
      expected.tenantId,
      expected.invoiceId,
      expected,
    );
    expect(transport.calls[0]).toEqual({
      method: 'GET',
      url: 'https://api.stripe.com/v1/account',
      headers: { Authorization: `Bearer ${stripeCustody.secretKey}` },
      timeoutMs: 15000,
    });
  });
  it.each([
    { ...expected, country: 'KE' },
    { ...expected, currency: 'KES' as const },
  ])(
    'refuses an incompatible country/currency before initiation',
    async (terms) => {
      await expect(stripe().create(terms)).rejects.toThrow(
        'PLATFORM_PAYMENT_PROVIDER_MISMATCH',
      );
      expect(stripeInitiation.initiate).not.toHaveBeenCalled();
    },
  );
  it('accepts raw bytes and rotating v1 signatures, ignoring unsigned debug metadata', () => {
    const raw = stripeEvent();
    expect(
      stripe().callback(
        raw,
        `v0=ignored,secret=debug,${signed(raw)},v1=${'0'.repeat(64)}`,
      ),
    ).toMatchObject({ eventId: 'evt_test1', providerRef: 'pi_test1' });
  });
  it.each([
    (_raw: Buffer) => undefined,
    (_raw: Buffer) => `t=0,v1=${'0'.repeat(64)}`,
    (raw: Buffer) => signed(raw, runtime.now().getTime() / 1000 - 301),
    (raw: Buffer) => signed(raw, runtime.now().getTime() / 1000 + 301),
    (raw: Buffer) => `${signed(raw)},t=1`,
    (raw: Buffer) => signed(raw).replace('v1=', 'v0='),
    (raw: Buffer) => `${'x'.repeat(8193)}${signed(raw)}`,
  ])(
    'refuses absent, stale, future, duplicate-timestamp and invalid signatures',
    (header) => {
      const raw = stripeEvent();
      expect(() => stripe().callback(raw, header(raw))).toThrow(
        'PLATFORM_PAYMENT_UNVERIFIED',
      );
    },
  );
  it('detects changed raw bytes rather than trusting reserialized JSON', () => {
    const raw = stripeEvent();
    expect(() =>
      stripe().callback(Buffer.concat([raw, Buffer.from(' ')]), signed(raw)),
    ).toThrow('PLATFORM_PAYMENT_UNVERIFIED');
  });
  it.each([
    Buffer.from('{'),
    Buffer.from('[]'),
    Buffer.alloc(65537),
    stripeEvent('charge.succeeded'),
    Buffer.from(
      JSON.stringify({
        ...JSON.parse(stripeEvent().toString()),
        livemode: true,
      }),
    ),
    Buffer.from(
      JSON.stringify({
        ...JSON.parse(stripeEvent().toString()),
        account: 'acct_other',
      }),
    ),
  ])('refuses signed malformed, live, foreign or unrelated events', (raw) => {
    expect(() => stripe().callback(raw, signed(raw))).toThrow(
      'PLATFORM_PAYMENT_UNVERIFIED',
    );
  });
  it('checks configured merchant and all server reservation fields before marking paid', async () => {
    const transport = new StripeSimulator();
    await expect(
      stripe(transport).reconcile(expected, {
        providerRef: 'pi_test1',
        merchantRequestId: '',
      }),
    ).resolves.toMatchObject({ status: 'paid' });
    expect(transport.calls[1]).toEqual({
      method: 'GET',
      url: 'https://api.stripe.com/v1/payment_intents/pi_test1',
      headers: { Authorization: `Bearer ${stripeCustody.secretKey}` },
      timeoutMs: 15000,
    });
  });
  it.each([
    { id: 'pi_other' },
    { livemode: true },
    { amount: 9999 },
    { amount_received: 9999 },
    { currency: 'kes' },
    { metadata: { ...stripeIntent().metadata, tenant_id: 'other' } },
    { metadata: { ...stripeIntent().metadata, invoice_id: 'other' } },
    {
      metadata: {
        ...stripeIntent().metadata,
        subscription_payment_id: 'other',
      },
    },
  ])('refuses mismatching authenticated financial evidence', async (patch) => {
    const transport = new StripeSimulator();
    transport.intent = { ...stripeIntent(), ...patch };
    await expect(
      stripe(transport).reconcile(expected, {
        providerRef: 'pi_test1',
        merchantRequestId: '',
      }),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
  });
  it.each([
    'processing',
    'requires_action',
    'requires_capture',
    'requires_confirmation',
    'requires_payment_method',
    'canceled',
  ])('maps %s without inventing captured money', async (status) => {
    const transport = new StripeSimulator();
    transport.intent = { ...stripeIntent(), status };
    await expect(
      stripe(transport).reconcile(expected, {
        providerRef: 'pi_test1',
        merchantRequestId: '',
      }),
    ).resolves.toMatchObject({
      status: status === 'canceled' ? 'failed' : 'pending',
    });
  });
  it('refuses unknown statuses and malformed provider bodies', async () => {
    const transport = new StripeSimulator();
    transport.intent = { ...stripeIntent(), status: 'unknown' };
    await expect(
      stripe(transport).reconcile(expected, {
        providerRef: 'pi_test1',
        merchantRequestId: '',
      }),
    ).rejects.toThrow('PLATFORM_PAYMENT_UNVERIFIED');
    transport.intent = null;
    await expect(
      stripe(transport).reconcile(expected, {
        providerRef: 'pi_test1',
        merchantRequestId: '',
      }),
    ).rejects.toThrow('PLATFORM_PAYMENT_UNVERIFIED');
  });
  it('does not use an API key belonging to a different merchant', async () => {
    const transport = new StripeSimulator();
    transport.account = 'acct_other';
    await expect(stripe(transport).create(expected)).rejects.toThrow(
      'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
    );
    expect(stripeInitiation.initiate).not.toHaveBeenCalled();
  });
  it('retains uncertainty on timeout/HTTP error and can retry the read', async () => {
    const transport = new StripeSimulator();
    transport.fail = true;
    await expect(
      stripe(transport).reconcile(expected, {
        providerRef: 'pi_test1',
        merchantRequestId: '',
      }),
    ).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
    transport.fail = false;
    transport.httpStatus = 503;
    await expect(
      stripe(transport).reconcile(expected, {
        providerRef: 'pi_test1',
        merchantRequestId: '',
      }),
    ).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
    transport.httpStatus = 200;
    await expect(
      stripe(transport).reconcile(expected, {
        providerRef: 'pi_test1',
        merchantRequestId: '',
      }),
    ).resolves.toMatchObject({ status: 'paid' });
  });
});

describe('Daraja sandbox adapter, hint-only callbacks', () => {
  it.each(['create', 'callback', 'reconcile'] as const)(
    'refuses %s without keys before I/O',
    async (entry) => {
      const transport = new MpesaSimulator();
      const adapter = new MpesaPlatformPaymentAdapter(
        runtime,
        null,
        mpesaInitiation,
        transport,
        mpesaConfirmation,
      );
      const run = () =>
        entry === 'create'
          ? adapter.create(kenya, '0711111111')
          : entry === 'callback'
            ? adapter.callback(mpesaCallback())
            : adapter.reconcile(kenya, mpesaBinding);
      await expect(Promise.resolve().then(run)).rejects.toThrow(
        'PROVIDER_NOT_CONFIGURED',
      );
      expect(transport.calls).toEqual([]);
      expect(mpesaInitiation.initiate).not.toHaveBeenCalled();
    },
  );
  it.each([
    { ...mpesaCustody, environment: 'production' as const },
    { ...mpesaCustody, consumerKey: '' },
    { ...mpesaCustody, consumerSecret: '' },
    { ...mpesaCustody, passkey: '' },
    { ...mpesaCustody, shortcode: 'bad' },
    { ...mpesaCustody, callbackSecret: 'short' },
    { ...mpesaCustody, callbackUrl: 'not-url' },
    { ...mpesaCustody, callbackUrl: 'http://callback.example.test/' },
    { ...mpesaCustody, callbackUrl: 'https://user@callback.example.test/' },
    { ...mpesaCustody, callbackUrl: 'https://callback.example.test/' },
    { ...mpesaCustody, callbackUrl: 'https://callback.example.test/?s=other' },
  ])('refuses live, incomplete and mismatched callback custody', (custody) => {
    expect(() =>
      new MpesaPlatformPaymentAdapter(
        runtime,
        custody,
        mpesaInitiation,
        new MpesaSimulator(),
        mpesaConfirmation,
      ).assertConfigured(),
    ).toThrow('PROVIDER_NOT_CONFIGURED');
  });
  it('refuses in release even with sandbox custody', () => {
    expect(() =>
      new MpesaPlatformPaymentAdapter(
        { ...runtime, mode: 'release' },
        mpesaCustody,
        mpesaInitiation,
        new MpesaSimulator(),
        mpesaConfirmation,
      ).assertConfigured(),
    ).toThrow('PROVIDER_NOT_CONFIGURED');
  });
  it('reuses existing STK initiation with the exact tenant, invoice and normalized phone', async () => {
    await expect(mpesa().create(kenya, '0711111111')).resolves.toEqual(
      mpesaBinding,
    );
    expect(mpesaInitiation.initiate).toHaveBeenCalledWith(
      kenya.tenantId,
      kenya.invoiceId,
      '254711111111',
      kenya,
    );
  });
  it.each([
    [
      { ...kenya, country: 'GH' },
      '0711111111',
      'PLATFORM_PAYMENT_PROVIDER_MISMATCH',
    ],
    [
      { ...kenya, currency: 'USD' as const },
      '0711111111',
      'PLATFORM_PAYMENT_PROVIDER_MISMATCH',
    ],
    [{ ...kenya, amountMinor: '750001' }, '0711111111', 'WHOLE_KES_REQUIRED'],
    [kenya, 'bad', 'PLATFORM_PAYMENT_PHONE_INVALID'],
    [kenya, undefined, 'PLATFORM_PAYMENT_PHONE_INVALID'],
  ] as const)(
    'refuses incompatible terms and malformed phone before initiation',
    async (terms, phone, code) => {
      await expect(mpesa().create(terms, phone)).rejects.toThrow(code);
      expect(mpesaInitiation.initiate).not.toHaveBeenCalled();
    },
  );
  it('requires callback custody but treats unsigned amount only as a hint', () => {
    expect(() => mpesa().callback(mpesaCallback())).toThrow(
      'PLATFORM_PAYMENT_UNVERIFIED',
    );
    expect(() => mpesa().callback(mpesaCallback(), 'other')).toThrow(
      'PLATFORM_PAYMENT_UNVERIFIED',
    );
    expect(
      mpesa().callback(mpesaCallback(0, 1), mpesaCustody.callbackSecret),
    ).toMatchObject(mpesaBinding);
    expect(mpesaConfirmation.read).not.toHaveBeenCalled();
  });
  it('queries the same checkout under sandbox merchant custody, then checks independent amount evidence', async () => {
    const transport = new MpesaSimulator();
    await expect(
      mpesa(transport).reconcile(kenya, mpesaBinding),
    ).resolves.toMatchObject({ status: 'paid' });
    expect(transport.calls[0]).toEqual({
      method: 'GET',
      url: 'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
      headers: {
        Authorization: `Basic ${Buffer.from(`${mpesaCustody.consumerKey}:${mpesaCustody.consumerSecret}`).toString('base64')}`,
      },
      body: undefined,
      timeoutMs: 15000,
    });
    expect(transport.calls[1]).toEqual({
      method: 'POST',
      url: 'https://sandbox.safaricom.co.ke/mpesa/stkpushquery/v1/query',
      headers: {
        Authorization: 'Bearer test-token-1',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        BusinessShortCode: mpesaCustody.shortcode,
        Password: Buffer.from(
          `${mpesaCustody.shortcode}${mpesaCustody.passkey}20261222090000`,
        ).toString('base64'),
        Timestamp: '20261222090000',
        CheckoutRequestID: 'checkout-1',
      }),
      timeoutMs: 15000,
    });
    expect(mpesaConfirmation.read).toHaveBeenCalledWith(mpesaBinding);
  });
  it('never promotes STK status or callback metadata into captured amount evidence', async () => {
    jest.mocked(mpesaConfirmation.read).mockResolvedValue(null);
    await expect(mpesa().reconcile(kenya, mpesaBinding)).resolves.toMatchObject(
      { status: 'indeterminate' },
    );
    const transport = new MpesaSimulator();
    transport.result = { ...object(transport.result), ResultCode: '1032' };
    await expect(
      mpesa(transport).reconcile(kenya, mpesaBinding),
    ).resolves.toMatchObject({ status: 'indeterminate' });
  });
  it.each([
    { providerRef: 'other' },
    { merchantRequestId: 'other' },
    { merchant: 'other' },
    { amountMinor: '1' },
    { currency: 'USD' },
    { invoiceId: 'other' },
    { paymentId: 'other' },
    { receipt: '' },
  ])(
    'refuses independently authenticated evidence mismatches',
    async (patch) => {
      jest
        .mocked(mpesaConfirmation.read)
        .mockResolvedValue({ ...confirmation(), ...patch });
      await expect(mpesa().reconcile(kenya, mpesaBinding)).rejects.toThrow(
        'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
      );
    },
  );
  it.each([
    { CheckoutRequestID: 'other' },
    { MerchantRequestID: 'other' },
    { ResponseCode: '1' },
  ])('refuses mismatching query identities and query errors', async (patch) => {
    const transport = new MpesaSimulator();
    transport.result = { ...object(transport.result), ...patch };
    await expect(
      mpesa(transport).reconcile(kenya, mpesaBinding),
    ).rejects.toThrow('PLATFORM_PAYMENT_UNVERIFIED');
    expect(mpesaConfirmation.read).not.toHaveBeenCalled();
  });
  it('accepts numeric success code but not malformed OAuth or missing query fields', async () => {
    const transport = new MpesaSimulator();
    transport.result = { ...object(transport.result), ResultCode: 0 };
    await expect(
      mpesa(transport).reconcile(kenya, mpesaBinding),
    ).resolves.toMatchObject({ status: 'paid' });
    transport.oauth = {};
    await expect(
      mpesa(transport).reconcile(kenya, mpesaBinding),
    ).rejects.toThrow('PLATFORM_PAYMENT_UNVERIFIED');
    transport.oauth = { access_token: 'test-token-1' };
    transport.result = {};
    await expect(
      mpesa(transport).reconcile(kenya, mpesaBinding),
    ).rejects.toThrow('PLATFORM_PAYMENT_UNVERIFIED');
  });
  it('preserves unknown outcomes on transport failure and HTTP refusal', async () => {
    const transport = new MpesaSimulator();
    transport.fail = true;
    await expect(
      mpesa(transport).reconcile(kenya, mpesaBinding),
    ).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
    transport.fail = false;
    transport.httpStatus = 503;
    await expect(
      mpesa(transport).reconcile(kenya, mpesaBinding),
    ).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
  });
});

describe('payment boundary input checks', () => {
  it('does not impose the Stripe eight-digit ceiling on M-Pesa whole-KES collections', async () => {
    const large = { ...kenya, amountMinor: '1000000000' };
    expect(() => validateExpected(large)).not.toThrow();
    await expect(mpesa().create(large, '0711111111')).resolves.toEqual(
      mpesaBinding,
    );
  });
  it.each(['create', 'reconcile'] as const)(
    'applies provider-specific upper bounds on %s',
    async (entry) => {
      const card = stripe();
      const mobile = mpesa();
      const cardTerms = { ...expected, amountMinor: '100000000' };
      const mobileTerms = { ...kenya, amountMinor: '1000000100' };
      await expect(
        entry === 'create'
          ? card.create(cardTerms)
          : card.reconcile(cardTerms, {
              providerRef: 'pi_test1',
              merchantRequestId: '',
            }),
      ).rejects.toThrow('PROVIDER_AMOUNT_INVALID');
      await expect(
        entry === 'create'
          ? mobile.create(mobileTerms, '0711111111')
          : mobile.reconcile(mobileTerms, mpesaBinding),
      ).rejects.toThrow('PROVIDER_AMOUNT_INVALID');
      expect(stripeInitiation.initiate).not.toHaveBeenCalled();
      expect(mpesaInitiation.initiate).not.toHaveBeenCalled();
    },
  );
  it('refuses initiation when the host cannot attest the existing services use the exact sandbox custody', async () => {
    jest.mocked(stripeInitiation.assertSandbox).mockReturnValue(false);
    jest.mocked(mpesaInitiation.assertSandbox).mockReturnValue(false);
    await expect(stripe().create(expected)).rejects.toThrow(
      'PROVIDER_NOT_CONFIGURED',
    );
    await expect(mpesa().create(kenya, '0711111111')).rejects.toThrow(
      'PROVIDER_NOT_CONFIGURED',
    );
    expect(stripeInitiation.initiate).not.toHaveBeenCalled();
    expect(mpesaInitiation.initiate).not.toHaveBeenCalled();
  });
  it.each([
    { ...expected, country: 'KE' },
    { ...expected, currency: 'KES' as const },
  ])('reconciliation also refuses incompatible Stripe terms', async (terms) => {
    await expect(
      stripe().reconcile(terms, {
        providerRef: 'pi_test1',
        merchantRequestId: '',
      }),
    ).rejects.toThrow('PLATFORM_PAYMENT_PROVIDER_MISMATCH');
  });
  it.each([
    [{ ...kenya, country: 'GH' }, 'PLATFORM_PAYMENT_PROVIDER_MISMATCH'],
    [
      { ...kenya, currency: 'USD' as const },
      'PLATFORM_PAYMENT_PROVIDER_MISMATCH',
    ],
    [{ ...kenya, amountMinor: '750001' }, 'WHOLE_KES_REQUIRED'],
  ] as const)(
    'reconciliation also refuses incompatible M-Pesa terms',
    async (terms, code) => {
      await expect(mpesa().reconcile(terms, mpesaBinding)).rejects.toThrow(
        code,
      );
    },
  );
  it.each([null, [], 1])('refuses non-object provider input', (value) =>
    expect(() => object(value)).toThrow('PLATFORM_PAYMENT_UNVERIFIED'),
  );
  it.each(['', 'x'.repeat(257), 1])('refuses invalid provider text', (value) =>
    expect(() => text(value)).toThrow('PLATFORM_PAYMENT_UNVERIFIED'),
  );
  it('bounds raw callback size before JSON parsing and compares unequal-length secrets safely', () => {
    expect(() => parseCallback(Buffer.alloc(65537))).toThrow(
      'PLATFORM_PAYMENT_UNVERIFIED',
    );
    expect(equal('a', 'bb')).toBe(false);
  });
  it.each([
    { paymentId: 'bad' },
    { quoteId: '' },
    { quoteId: 'x'.repeat(129) },
    { country: 'ke' },
    { currency: 'BAD' },
    { amountMinor: '0' },
    { amountMinor: '1.5' },
    { amountMinor: '1'.repeat(65) },
  ])('refuses malformed authoritative quote fields', (patch) => {
    expect(() => validateExpected({ ...expected, ...patch })).toThrow(
      'PLATFORM_PAYMENT_INVALID_QUOTE',
    );
  });
});
