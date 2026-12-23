import axios from 'axios';
import {
  createStripeSubscriptionIntent,
  DefinitiveStripeSubscriptionRejection,
  recoverStripeSubscriptionIntent,
  UnknownStripeSubscriptionOutcome,
} from './subscription-stripe-provider.helper';

jest.mock('axios');
const mockedAxios = jest.mocked(axios);

const TERMS = {
  secretKey: 'sk_test_platform',
  livemode: false,
  amountMinor: 12550,
  currency: 'KES',
  tenantId: '22222222-2222-4222-8222-222222222222',
  invoiceId: '11111111-1111-4111-8111-111111111111',
  paymentId: '33333333-3333-4333-8333-333333333333',
};

const intent = (overrides: Record<string, unknown> = {}) => ({
  id: 'pi_exact',
  amount: 12550,
  currency: 'kes',
  livemode: false,
  status: 'requires_payment_method',
  client_secret: 'pi_exact_secret',
  metadata: {
    tenant_id: TERMS.tenantId,
    invoice_id: TERMS.invoiceId,
    subscription_payment_id: TERMS.paymentId,
  },
  ...overrides,
});

describe('subscription Stripe provider boundary', () => {
  beforeEach(() => jest.clearAllMocks());

  it('binds amount, currency, tenant, invoice and payment to one idempotent intent', async () => {
    mockedAxios.post.mockResolvedValue({ data: intent() });
    await expect(
      createStripeSubscriptionIntent(TERMS, 'reservation-key'),
    ).resolves.toEqual({
      id: 'pi_exact',
      status: 'requires_payment_method',
      clientSecret: 'pi_exact_secret',
    });
    const [url, body, config] = mockedAxios.post.mock.calls[0];
    expect(url).toBe('https://api.stripe.com/v1/payment_intents');
    const params = new URLSearchParams(body as string);
    expect(Object.fromEntries(params)).toMatchObject({
      amount: '12550',
      currency: 'kes',
      'metadata[tenant_id]': TERMS.tenantId,
      'metadata[invoice_id]': TERMS.invoiceId,
      'metadata[subscription_payment_id]': TERMS.paymentId,
    });
    expect(config?.headers).toMatchObject({
      'Idempotency-Key': 'reservation-key',
      Authorization: `Bearer ${TERMS.secretKey}`,
    });
  });

  it('fails closed when provider state contradicts the durable reservation', async () => {
    mockedAxios.post.mockResolvedValue({ data: intent({ amount: 12551 }) });
    await expect(
      createStripeSubscriptionIntent(TERMS, 'reservation-key'),
    ).rejects.toBeInstanceOf(UnknownStripeSubscriptionOutcome);
  });

  it.each([
    null,
    [],
    'accepted',
    intent({ metadata: null }),
    intent({ metadata: [] }),
    intent({ client_secret: null }),
  ])(
    'rejects malformed intent or missing creation credentials (%#)',
    async (payload) => {
      mockedAxios.post.mockResolvedValue({ data: payload });
      await expect(
        createStripeSubscriptionIntent(TERMS, 'reservation-key'),
      ).rejects.toBeInstanceOf(UnknownStripeSubscriptionOutcome);
    },
  );

  it.each([null, 'network failure'])(
    'retains an unknown outcome for opaque adapter failures (%#)',
    async (failure) => {
      mockedAxios.post.mockRejectedValue(failure);
      await expect(
        createStripeSubscriptionIntent(TERMS, 'reservation-key'),
      ).rejects.toBeInstanceOf(UnknownStripeSubscriptionOutcome);
    },
  );

  it('does not create a replacement intent when reading the existing intent fails', async () => {
    mockedAxios.get.mockRejectedValue(new Error('recovery unavailable'));
    await expect(
      recoverStripeSubscriptionIntent(TERMS, 'pi_exact'),
    ).rejects.toBeInstanceOf(UnknownStripeSubscriptionOutcome);
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('classifies only a proven provider rejection as repeatable', async () => {
    mockedAxios.post.mockRejectedValue({
      response: {
        status: 400,
        data: { error: { type: 'invalid_request_error' } },
      },
    });
    await expect(
      createStripeSubscriptionIntent(TERMS, 'reservation-key'),
    ).rejects.toBeInstanceOf(DefinitiveStripeSubscriptionRejection);

    mockedAxios.post.mockRejectedValue({ response: { status: 400, data: {} } });
    await expect(
      createStripeSubscriptionIntent(TERMS, 'reservation-key'),
    ).rejects.toBeInstanceOf(UnknownStripeSubscriptionOutcome);

    mockedAxios.post.mockRejectedValue({
      response: {
        status: 400,
        data: {
          error: {
            type: 'invalid_request_error',
            code: 'idempotency_key_in_use',
          },
        },
      },
    });
    await expect(
      createStripeSubscriptionIntent(TERMS, 'reservation-key'),
    ).rejects.toBeInstanceOf(UnknownStripeSubscriptionOutcome);

    mockedAxios.post.mockRejectedValue({ response: { status: 503, data: {} } });
    await expect(
      createStripeSubscriptionIntent(TERMS, 'reservation-key'),
    ).rejects.toBeInstanceOf(UnknownStripeSubscriptionOutcome);
  });

  it.each(['code', 'message', 'param'])(
    'does not coerce a malformed %s into definitive no-effect proof',
    async (field) => {
      mockedAxios.post.mockRejectedValue({
        response: {
          status: 400,
          data: {
            error: {
              type: 'invalid_request_error',
              [field]: { uncertain: true },
            },
          },
        },
      });
      await expect(
        createStripeSubscriptionIntent(TERMS, 'reservation-key'),
      ).rejects.toBeInstanceOf(UnknownStripeSubscriptionOutcome);
    },
  );

  const outcome = async (run: Promise<unknown>) =>
    run.then(
      (value) => value,
      (error: object) => error.constructor.name,
    );

  it.each([
    [12550, 12550],
    [12550, 12551],
    [12550, '12550'],
    [1, 1],
    [50, 5],
    [99999999, 99999999],
    [999999999999999, 999999999999999],
  ])(
    'gives the same request and verdict for terms %s as text and as a number (provider amount %j)',
    async (amountMinor, provided) => {
      mockedAxios.post.mockResolvedValue({
        data: intent({ amount: provided }),
      });
      mockedAxios.get.mockResolvedValue({ data: intent({ amount: provided }) });
      const seen = [];
      for (const amount of [amountMinor, String(amountMinor)]) {
        mockedAxios.post.mockClear();
        const terms = { ...TERMS, amountMinor: amount };
        const created = await outcome(
          createStripeSubscriptionIntent(terms, 'reservation-key'),
        );
        const recovered = await outcome(
          recoverStripeSubscriptionIntent(terms, 'pi_exact'),
        );
        seen.push({
          created,
          recovered,
          body: mockedAxios.post.mock.calls[0][1],
        });
      }
      expect(seen[1]).toEqual(seen[0]);
      expect(seen[0].body).toContain(`amount=${amountMinor}&`);
      expect(seen[0].created).toEqual(
        provided === amountMinor
          ? expect.objectContaining({ id: 'pi_exact' })
          : 'UnknownStripeSubscriptionOutcome',
      );
    },
  );

  it.each([
    '',
    ' 12550',
    '12550 ',
    '12550\n',
    '012550',
    '-12550',
    '+12550',
    '125.50',
    '1255e1',
    '0x3106',
    '1000000000000000',
  ])(
    'refuses the amount text %j before any request is sent',
    async (amountMinor) => {
      const terms = { ...TERMS, amountMinor };
      await expect(
        createStripeSubscriptionIntent(terms, 'reservation-key'),
      ).rejects.toBeInstanceOf(DefinitiveStripeSubscriptionRejection);
      await expect(
        recoverStripeSubscriptionIntent(terms, 'pi_exact'),
      ).rejects.toBeInstanceOf(UnknownStripeSubscriptionOutcome);
      expect(mockedAxios.post).not.toHaveBeenCalled();
      expect(mockedAxios.get).not.toHaveBeenCalled();
    },
  );

  describe('INV-MONEY-271 the helper cannot be given another client', () => {
    /** It answers well, so only the call count can tell it was used. */
    const other = () => ({
      post: jest.fn().mockResolvedValue({ data: intent() }),
      get: jest.fn().mockResolvedValue({ data: intent() }),
    });

    it('creates through the wrapped client when a caller passes one', async () => {
      mockedAxios.post.mockResolvedValue({ data: intent() });
      const planted = other();
      await Reflect.apply(createStripeSubscriptionIntent, undefined, [
        TERMS,
        'reservation-key',
        planted,
      ]);
      expect(planted.post).not.toHaveBeenCalled();
      expect(mockedAxios.post).toHaveBeenCalledTimes(1);
    });

    it('recovers through the wrapped client when a caller passes one', async () => {
      mockedAxios.get.mockResolvedValue({ data: intent() });
      const planted = other();
      await Reflect.apply(recoverStripeSubscriptionIntent, undefined, [
        TERMS,
        'pi_exact',
        planted,
      ]);
      expect(planted.get).not.toHaveBeenCalled();
      expect(mockedAxios.get).toHaveBeenCalledTimes(1);
    });

    it('asks the wrapped client to follow no redirect', async () => {
      mockedAxios.post.mockResolvedValue({ data: intent() });
      mockedAxios.get.mockResolvedValue({ data: intent() });
      await createStripeSubscriptionIntent(TERMS, 'reservation-key');
      await recoverStripeSubscriptionIntent(TERMS, 'pi_exact');
      expect(mockedAxios.post.mock.calls[0][2]?.maxRedirects).toBe(0);
      expect(mockedAxios.get.mock.calls[0][1]?.maxRedirects).toBe(0);
    });
  });

  it('recovers only the exact provider object for this reservation', async () => {
    mockedAxios.get.mockResolvedValue({ data: intent() });
    await expect(
      recoverStripeSubscriptionIntent(TERMS, 'pi_exact'),
    ).resolves.toMatchObject({
      id: 'pi_exact',
      clientSecret: 'pi_exact_secret',
    });
    mockedAxios.get.mockResolvedValue({ data: intent({ id: 'pi_other' }) });
    await expect(
      recoverStripeSubscriptionIntent(TERMS, 'pi_exact'),
    ).rejects.toBeInstanceOf(UnknownStripeSubscriptionOutcome);
  });
});
