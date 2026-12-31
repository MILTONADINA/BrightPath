import {
  appendMpesaSubscriptionReservationHint,
  MpesaSubscriptionDefinitiveRejection,
  MpesaSubscriptionOutcomeUnknown,
  MpesaSubscriptionRequestNotSentError,
  normalizeMpesaSubscriptionPhone,
  requestMpesaSubscriptionCollection,
  resolveMpesaSubscriptionProviderConfig,
} from './subscription-mpesa-provider.helper';

const IDENTITY = {
  paymentId: '33333333-3333-4333-8333-333333333333',
  tenantId: '22222222-2222-4222-8222-222222222222',
  invoiceId: '11111111-1111-4111-8111-111111111111',
  localReference: 'mpesa-reservation:33333333-3333-4333-8333-333333333333',
};
const SECRET = 'webhook-test-secret-0123456789-abcd'; // 35 chars
const CONFIG = {
  consumerKey: 'consumer-key',
  consumerSecret: 'consumer-secret',
  passkey: 'passkey',
  shortcode: '174379',
  callbackUrl: `https://callback.example.test/mpesa/subscription?s=${SECRET}`,
  environment: 'sandbox' as const,
};

describe('subscription M-Pesa provider boundary', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('fails closed unless every credential and the verified callback are explicit', () => {
    const env = {
      MPESA_CONSUMER_KEY: CONFIG.consumerKey,
      MPESA_CONSUMER_SECRET: CONFIG.consumerSecret,
      MPESA_PASSKEY: CONFIG.passkey,
      MPESA_SHORTCODE: CONFIG.shortcode,
      MPESA_CALLBACK_URL: CONFIG.callbackUrl,
      MPESA_WEBHOOK_SECRET: SECRET,
      MPESA_ENVIRONMENT: CONFIG.environment,
    } as NodeJS.ProcessEnv;
    expect(resolveMpesaSubscriptionProviderConfig(env)).toEqual(CONFIG);
    expect(
      resolveMpesaSubscriptionProviderConfig({
        ...env,
        MPESA_WEBHOOK_SECRET: 'different-secret-0123456789-abcdefg',
      }),
    ).toBeNull();
    expect(
      resolveMpesaSubscriptionProviderConfig({
        ...env,
        MPESA_ENVIRONMENT: undefined,
      }),
    ).toBeNull();
  });

  it('refuses a webhook secret below the 32-character floor even when the URL carries it', () => {
    const base = {
      MPESA_CONSUMER_KEY: CONFIG.consumerKey,
      MPESA_CONSUMER_SECRET: CONFIG.consumerSecret,
      MPESA_PASSKEY: CONFIG.passkey,
      MPESA_SHORTCODE: CONFIG.shortcode,
      MPESA_ENVIRONMENT: CONFIG.environment,
    };
    const callbackWith = (secret: string) =>
      `https://callback.example.test/mpesa/subscription?s=${secret}`;
    const short31 = 'a'.repeat(31);
    const ok32 = 'a'.repeat(32);
    expect(
      resolveMpesaSubscriptionProviderConfig({
        ...base,
        MPESA_CALLBACK_URL: callbackWith(short31),
        MPESA_WEBHOOK_SECRET: short31,
      } as NodeJS.ProcessEnv),
    ).toBeNull();
    expect(
      resolveMpesaSubscriptionProviderConfig({
        ...base,
        MPESA_CALLBACK_URL: callbackWith(ok32),
        MPESA_WEBHOOK_SECRET: ok32,
      } as NodeJS.ProcessEnv)?.callbackUrl,
    ).toBe(callbackWith(ok32));
  });

  it('trims the webhook secret before the floor and before building the callback URL', () => {
    const base = {
      MPESA_CONSUMER_KEY: CONFIG.consumerKey,
      MPESA_CONSUMER_SECRET: CONFIG.consumerSecret,
      MPESA_PASSKEY: CONFIG.passkey,
      MPESA_SHORTCODE: CONFIG.shortcode,
      MPESA_ENVIRONMENT: CONFIG.environment,
    };
    const callbackWith = (secret: string) =>
      `https://callback.example.test/mpesa/subscription?s=${secret}`;
    const ok32 = 'a'.repeat(32);
    // Padding is not secret material: the trimmed value is what is registered.
    expect(
      resolveMpesaSubscriptionProviderConfig({
        ...base,
        MPESA_CALLBACK_URL: callbackWith(ok32),
        MPESA_WEBHOOK_SECRET: `  ${ok32}\n`,
      } as NodeJS.ProcessEnv)?.callbackUrl,
    ).toBe(callbackWith(ok32));
    // Padding must not lift a 31-character secret over the floor.
    expect(
      resolveMpesaSubscriptionProviderConfig({
        ...base,
        MPESA_CALLBACK_URL: callbackWith('a'.repeat(31)),
        MPESA_WEBHOOK_SECRET: `  ${'a'.repeat(31)}  `,
      } as NodeJS.ProcessEnv),
    ).toBeNull();
  });

  it.each([
    'not a URL',
    `http://callback.example.test/mpesa/subscription?s=${SECRET}`,
    `https://user:password@callback.example.test/mpesa/subscription?s=${SECRET}`,
    'https://callback.example.test/mpesa/subscription',
  ])('rejects an unsafe or wrong callback target: %s', (callbackUrl) => {
    expect(
      resolveMpesaSubscriptionProviderConfig({
        MPESA_CONSUMER_KEY: CONFIG.consumerKey,
        MPESA_CONSUMER_SECRET: CONFIG.consumerSecret,
        MPESA_PASSKEY: CONFIG.passkey,
        MPESA_SHORTCODE: CONFIG.shortcode,
        MPESA_CALLBACK_URL: callbackUrl,
        MPESA_WEBHOOK_SECRET: SECRET,
        MPESA_ENVIRONMENT: CONFIG.environment,
      }),
    ).toBeNull();
  });

  it('names and requires no Edge webhook: a non-Edge https target carrying the secret is accepted, the Edge path is not special', () => {
    const env = {
      MPESA_CONSUMER_KEY: CONFIG.consumerKey,
      MPESA_CONSUMER_SECRET: CONFIG.consumerSecret,
      MPESA_PASSKEY: CONFIG.passkey,
      MPESA_SHORTCODE: CONFIG.shortcode,
      MPESA_WEBHOOK_SECRET: SECRET,
      MPESA_ENVIRONMENT: CONFIG.environment,
    } as NodeJS.ProcessEnv;
    const nonEdge = `https://api.example.test/any/path?s=${SECRET}`;
    expect(
      resolveMpesaSubscriptionProviderConfig({
        ...env,
        MPESA_CALLBACK_URL: nonEdge,
      })?.callbackUrl,
    ).toBe(nonEdge);
    // The old Edge path-secret form (`.../mpesa-webhook/<secret>`) no longer
    // counts as carrying the secret.
    expect(
      resolveMpesaSubscriptionProviderConfig({
        ...env,
        MPESA_CALLBACK_URL: `https://project.supabase.co/functions/v1/mpesa-webhook/${SECRET}`,
      }),
    ).toBeNull();
  });

  it.each([
    { ok: false, json: async () => ({ access_token: 'not-authorized' }) },
    { ok: true, json: async () => ({}) },
    { ok: true, json: async () => ({ access_token: 123 }) },
    {
      ok: true,
      json: async () => {
        throw new SyntaxError('malformed token response');
      },
    },
  ])(
    'never dispatches a collection after failed OAuth admission (%#)',
    async (response) => {
      const send = jest.fn().mockResolvedValue(response);
      global.fetch = send;
      await expect(
        requestMpesaSubscriptionCollection({
          config: CONFIG,
          identity: IDENTITY,
          phoneNumber: '254712345678',
          amount: 400,
        }),
      ).rejects.toBeInstanceOf(MpesaSubscriptionRequestNotSentError);
      expect(send).toHaveBeenCalledTimes(1);
      expect(String(send.mock.calls[0][0])).toContain('/oauth/v1/generate');
    },
  );

  it.each([
    null,
    [],
    'accepted',
    {},
    { ResponseCode: 0 },
    { ResponseCode: '0', MerchantRequestID: 'merchant-1' },
    {
      ResponseCode: '0',
      MerchantRequestID: 'merchant-1',
      CheckoutRequestID: 'checkout-1',
      CustomerMessage: 123,
    },
  ])(
    'preserves an unknown outcome for malformed successful dispatch JSON (%#)',
    async (payload) => {
      const send = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ access_token: 'token' }),
        })
        .mockResolvedValueOnce({ ok: true, json: async () => payload });
      global.fetch = send;
      await expect(
        requestMpesaSubscriptionCollection({
          config: CONFIG,
          identity: IDENTITY,
          phoneNumber: '254712345678',
          amount: 400,
        }),
      ).rejects.toBeInstanceOf(MpesaSubscriptionOutcomeUnknown);
      expect(send).toHaveBeenCalledTimes(2);
    },
  );

  it.each([false, true])(
    'preserves an unknown outcome when dispatch JSON cannot be read (HTTP ok=%s)',
    async (ok) => {
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ access_token: 'token' }),
        })
        .mockResolvedValueOnce({
          ok,
          json: async () => {
            throw new SyntaxError('unreadable dispatch response');
          },
        });
      await expect(
        requestMpesaSubscriptionCollection({
          config: CONFIG,
          identity: IDENTITY,
          phoneNumber: '254712345678',
          amount: 400,
        }),
      ).rejects.toBeInstanceOf(MpesaSubscriptionOutcomeUnknown);
    },
  );

  it('recognizes an explicit nonzero provider response as rejection, not success', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: 'token' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ResponseCode: '1',
          ResponseDescription: 'Request rejected',
        }),
      });
    await expect(
      requestMpesaSubscriptionCollection({
        config: CONFIG,
        identity: IDENTITY,
        phoneNumber: '254712345678',
        amount: 400,
      }),
    ).rejects.toBeInstanceOf(MpesaSubscriptionDefinitiveRejection);
  });

  it.each([null, [], 'gateway failure'])(
    'does not treat a malformed HTTP rejection as proof that no request was accepted (%#)',
    async (payload) => {
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ access_token: 'token' }),
        })
        .mockResolvedValueOnce({ ok: false, json: async () => payload });
      await expect(
        requestMpesaSubscriptionCollection({
          config: CONFIG,
          identity: IDENTITY,
          phoneNumber: '254712345678',
          amount: 400,
        }),
      ).rejects.toBeInstanceOf(MpesaSubscriptionOutcomeUnknown);
    },
  );

  it('normalizes accepted Kenyan spellings and preserves callback recovery identity', () => {
    expect(normalizeMpesaSubscriptionPhone('0712345678')).toBe('254712345678');
    expect(normalizeMpesaSubscriptionPhone('+254712345678')).toBe(
      '254712345678',
    );
    const callback = new URL(
      appendMpesaSubscriptionReservationHint(CONFIG.callbackUrl, IDENTITY),
    );
    expect(callback.searchParams.get('reservation')).toBe(
      IDENTITY.localReference,
    );
    expect(callback.searchParams.get('reservation_id')).toBe(
      IDENTITY.paymentId,
    );
    expect(callback.searchParams.get('reservation_tenant')).toBe(
      IDENTITY.tenantId,
    );
  });

  it('sends one exact whole-KES request with no browser-owned amount', async () => {
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({ access_token: 'token' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({
          ResponseCode: '0',
          MerchantRequestID: 'merchant-1',
          CheckoutRequestID: 'checkout-1',
          CustomerMessage: 'Prompt sent',
        }),
      });
    global.fetch = fetchMock as typeof fetch;

    await expect(
      requestMpesaSubscriptionCollection({
        config: CONFIG,
        identity: IDENTITY,
        phoneNumber: '254712345678',
        amount: 400,
      }),
    ).resolves.toMatchObject({ CheckoutRequestID: 'checkout-1' });
    const request = fetchMock.mock.calls[1][1];
    const body = JSON.parse(request.body as string);
    expect(body.Amount).toBe(400);
    expect(body.PhoneNumber).toBe('254712345678');
    expect(body.TransactionDesc).toBe('BrightPath subscription payment');
    expect(new URL(body.CallBackURL).searchParams.get('reservation_id')).toBe(
      IDENTITY.paymentId,
    );
  });

  it('separates pre-send failure, definitive rejection and ambiguous dispatch', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('token network'));
    await expect(
      requestMpesaSubscriptionCollection({
        config: CONFIG,
        identity: IDENTITY,
        phoneNumber: '254712345678',
        amount: 400,
      }),
    ).rejects.toBeInstanceOf(MpesaSubscriptionRequestNotSentError);

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({ access_token: 'token' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: jest.fn().mockResolvedValue({
          errorCode: '400.002.02',
          errorMessage: 'Bad request',
        }),
      });
    await expect(
      requestMpesaSubscriptionCollection({
        config: CONFIG,
        identity: IDENTITY,
        phoneNumber: '254712345678',
        amount: 400,
      }),
    ).rejects.toBeInstanceOf(MpesaSubscriptionDefinitiveRejection);

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({ access_token: 'token' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: jest.fn().mockResolvedValue({}),
      });
    await expect(
      requestMpesaSubscriptionCollection({
        config: CONFIG,
        identity: IDENTITY,
        phoneNumber: '254712345678',
        amount: 400,
      }),
    ).rejects.toBeInstanceOf(MpesaSubscriptionOutcomeUnknown);

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({ access_token: 'token' }),
      })
      .mockRejectedValueOnce(new Error('timeout after send'));
    await expect(
      requestMpesaSubscriptionCollection({
        config: CONFIG,
        identity: IDENTITY,
        phoneNumber: '254712345678',
        amount: 400,
      }),
    ).rejects.toBeInstanceOf(MpesaSubscriptionOutcomeUnknown);
  });

  /** A collection whose token succeeds and whose STK push answers `status`. */
  const pushAnswering = (status: number) => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({ access_token: 'token' }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status,
        json: jest.fn().mockResolvedValue({
          errorCode: '500.001.1001',
          errorMessage: 'Unable to lock subscriber',
        }),
      });
    return requestMpesaSubscriptionCollection({
      config: CONFIG,
      identity: IDENTITY,
      phoneNumber: '254712345678',
      amount: 400,
    });
  };

  it.each([429, 500, 502, 503, 504])(
    'F1 keeps an HTTP %s answer unknown even with a provider error body',
    async (status) => {
      await expect(pushAnswering(status)).rejects.toBeInstanceOf(
        MpesaSubscriptionOutcomeUnknown,
      );
    },
  );

  it.each([400, 401, 403, 404])(
    'F1 still reads an HTTP %s answer with a provider error body as rejected',
    async (status) => {
      await expect(pushAnswering(status)).rejects.toBeInstanceOf(
        MpesaSubscriptionDefinitiveRejection,
      );
    },
  );

  const accepting = () =>
    jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({ access_token: 'token' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({
          ResponseCode: '0',
          MerchantRequestID: 'merchant-1',
          CheckoutRequestID: 'checkout-1',
          CustomerMessage: 'Prompt sent',
        }),
      });
  type Collection = Parameters<typeof requestMpesaSubscriptionCollection>[0];
  const collect = async (amount: Collection['amount']) => {
    const send = accepting();
    global.fetch = send;
    const result = await requestMpesaSubscriptionCollection({
      config: CONFIG,
      identity: IDENTITY,
      phoneNumber: '254712345678',
      amount,
      now: new Date('2026-12-22T12:00:00Z'),
    });
    return { result, body: send.mock.calls[1][1].body as string };
  };

  it.each([0, 1, 400, 1500, 10000000, 999999999999999])(
    'puts the same bytes on the wire for amount %s as text and as a number',
    async (amount) => {
      const number = await collect(amount);
      const text = await collect(String(amount));
      expect(text.body).toBe(number.body);
      expect(text.result).toEqual(number.result);
      expect(text.body).toContain(`"Amount":${amount},`);
    },
  );

  it.each([
    '',
    ' 400',
    '400 ',
    '400\n',
    '0400',
    '00',
    '-1',
    '+400',
    '400.00',
    '4e2',
    '0x190',
    '400,1',
    '1000000000000000',
    '400,"PartyB":"1"',
  ])(
    'refuses the amount text %j before any request is sent',
    async (amount) => {
      const send = accepting();
      global.fetch = send;
      await expect(
        requestMpesaSubscriptionCollection({
          config: CONFIG,
          identity: IDENTITY,
          phoneNumber: '254712345678',
          amount,
        }),
      ).rejects.toBeInstanceOf(MpesaSubscriptionRequestNotSentError);
      expect(send).not.toHaveBeenCalled();
    },
  );

  it('INV-MONEY-271 cannot be given another client', async () => {
    global.fetch = accepting();
    const planted = accepting();
    // Not a fresh literal, so an extra member is accepted by the type checker.
    const args = {
      config: CONFIG,
      identity: IDENTITY,
      phoneNumber: '254712345678',
      amount: 400,
      send: planted,
    };
    await requestMpesaSubscriptionCollection(args);
    expect(planted).not.toHaveBeenCalled();
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });

  it('INV-MONEY-271 asks fetch to follow no redirect', async () => {
    const send = accepting();
    global.fetch = send;
    await requestMpesaSubscriptionCollection({
      config: CONFIG,
      identity: IDENTITY,
      phoneNumber: '254712345678',
      amount: 400,
    });
    const inits = send.mock.calls.map((call) => call[1] as RequestInit);
    expect(inits.map((init) => init.redirect)).toEqual(['error', 'error']);
  });

  it('treats malformed 2xx provider objects as ambiguous, never rejected', async () => {
    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({ access_token: 'token' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: jest.fn().mockResolvedValue({ ResponseCode: '1' }),
      });

    await expect(
      requestMpesaSubscriptionCollection({
        config: CONFIG,
        identity: IDENTITY,
        phoneNumber: '254712345678',
        amount: 400,
      }),
    ).rejects.toBeInstanceOf(MpesaSubscriptionOutcomeUnknown);
  });
});
