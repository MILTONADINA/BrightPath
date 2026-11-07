import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { PaymentProviderQueryService } from './payment-provider-query.service';
import { reconcileStaleSubscriptionPayments } from './payment-cleanup-subscriptions.helper';

describe('PaymentProviderQueryService.queryMpesaStatus', () => {
  const config = {
    get: jest.fn((key: string, fallback?: unknown) => {
      const values: Record<string, unknown> = {
        MPESA_CONSUMER_KEY: 'ck',
        MPESA_CONSUMER_SECRET: 'cs',
        MPESA_ENVIRONMENT: 'sandbox',
        MPESA_SHORTCODE: '174379',
        MPESA_PASSKEY: 'pk',
      };
      return key in values ? values[key] : fallback;
    }),
  } as unknown as ConfigService;

  const service = new PaymentProviderQueryService(config);

  function mockDaraja(resultCode: string | number): void {
    global.fetch = jest
      .fn()
      // OAuth token call
      .mockResolvedValueOnce({
        json: async () => ({ access_token: 'tok' }),
      })
      // STK-push query call
      .mockResolvedValueOnce({
        json: async () => ({ ResultCode: resultCode }),
      }) as unknown as typeof fetch;
  }

  afterEach(() => jest.restoreAllMocks());

  it('refuses to settle ResultCode 0 without authenticated money', async () => {
    mockDaraja('0');
    await expect(service.queryMpesaStatus('req-0')).resolves.toEqual({
      status: 'unknown',
      provider_reference: 'req-0',
    });
  });

  // Locking test: terminal failure code '1' (insufficient balance) must be
  // 'failed', not 'pending' — otherwise a definitively-failed STK whose webhook
  // never arrives stays 'pending' forever.
  it("classifies terminal ResultCode '1' (insufficient balance) as failed", async () => {
    mockDaraja('1');
    await expect(service.queryMpesaStatus('req-1')).resolves.toEqual({
      status: 'failed',
      provider: 'mpesa',
      provider_reference: 'req-1',
    });
  });

  // Locking test: terminal failure code '2001' (wrong PIN) must be 'failed'.
  it("classifies terminal ResultCode '2001' (wrong PIN) as failed", async () => {
    mockDaraja('2001');
    await expect(service.queryMpesaStatus('req-2001')).resolves.toEqual({
      status: 'failed',
      provider: 'mpesa',
      provider_reference: 'req-2001',
    });
  });

  it('leaves an unknown non-zero ResultCode reconcilable (pending)', async () => {
    mockDaraja('500');
    await expect(service.queryMpesaStatus('req-500')).resolves.toEqual({
      status: 'pending',
      provider_reference: 'req-500',
    });
  });

  it('queries Stripe PaymentIntents with the supplied tenant merchant secret', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'pi_tenant_1',
        status: 'succeeded',
        amount_received: 12500,
        currency: 'kes',
        livemode: false,
      }),
    }) as unknown as typeof fetch;

    await expect(
      (service.queryProviderStatus as any)('stripe', 'pi_tenant_1', {
        is_enabled: true,
        secret_key: 'sk_test_tenant_1',
      }),
    ).resolves.toMatchObject({
      status: 'completed',
      provider: 'stripe',
      provider_reference: 'pi_tenant_1',
      provider_amount: '125.00',
      provider_currency: 'KES',
      provider_livemode: false,
      provider_source: 'tenant',
    });
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/payment_intents/pi_tenant_1'),
      expect.objectContaining({
        headers: { Authorization: 'Bearer sk_test_tenant_1' },
      }),
    );
  });

  it('uses supplied tenant M-Pesa credentials instead of global credentials', async () => {
    mockDaraja('0');

    await expect(
      (service.queryProviderStatus as any)('mpesa', 'req-tenant', {
        is_enabled: true,
        is_sandbox: true,
        consumer_key: 'tenant-key',
        consumer_secret: 'tenant-secret',
        business_shortcode: '600111',
        passkey: 'tenant-passkey',
      }),
    ).resolves.toEqual({
      status: 'unknown',
      provider_reference: 'req-tenant',
    });
    expect(global.fetch).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('/oauth/v1/generate'),
      expect.objectContaining({
        headers: {
          Authorization: `Basic ${Buffer.from(
            'tenant-key:tenant-secret',
          ).toString('base64')}`,
        },
      }),
    );
  });
});

describe('PaymentProviderQueryService MTN recovery', () => {
  const values: Record<string, string> = {
    MTN_API_USER: 'mtn-api-user-tag-41',
    MTN_API_KEY: 'mtn-api-key-tag-43',
    MTN_SUBSCRIPTION_KEY: 'mtn-subscription-tag-47',
    MTN_COLLECTION_SUBSCRIPTION_KEY: 'mtn-subscription-tag-47',
    MTN_ENVIRONMENT: 'sandbox',
    MTN_TARGET_ENVIRONMENT: 'sandbox',
  };
  const config = {
    get: jest.fn((key: string, fallback?: unknown) => values[key] ?? fallback),
  } as unknown as ConfigService;

  const response = (data: Record<string, unknown>, ok = true): Response =>
    ({ ok, json: jest.fn().mockResolvedValue(data) }) as unknown as Response;

  function authenticatedMtn(fetchMock: jest.MockedFunction<typeof fetch>) {
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      if (url.endsWith('/collection/token/')) {
        const expected = Buffer.from(
          `${values.MTN_API_USER}:${values.MTN_API_KEY}`,
        ).toString('base64');
        if (
          init?.method === 'POST' &&
          headers.get('Authorization') === `Basic ${expected}` &&
          headers.get('Ocp-Apim-Subscription-Key') ===
            values.MTN_SUBSCRIPTION_KEY
        ) {
          return response({ access_token: 'mtn-oauth-token-tag-53' });
        }
        return response({ error: 'invalid client credentials' }, false);
      }
      if (
        url.endsWith('/collection/v1_0/requesttopay/mtn-reference-tag-59') &&
        headers.get('Authorization') === 'Bearer mtn-oauth-token-tag-53' &&
        headers.get('Ocp-Apim-Subscription-Key') ===
          values.MTN_SUBSCRIPTION_KEY &&
        headers.get('X-Target-Environment') === 'sandbox'
      ) {
        return response({
          status: 'SUCCESSFUL',
          amount: '7319.00',
          currency: 'UGX',
        });
      }
      return response({ error: 'missing or invalid bearer' }, false);
    });
  }

  function subscriptionLedger(initialStatus: 'pending' | 'completed') {
    const callbackDate = new Date('2026-08-14T09:41:00.000Z');
    const state = {
      payment: {
        id: 'subscription-payment-tag-61',
        tenant_id: 'tenant-tag-67',
        invoice_id: 'subscription-invoice-tag-71',
        amount: 7319,
        currency: 'UGX',
        payment_method: 'mtn',
        payment_reference: 'mtn-reference-tag-59',
        status: initialStatus,
        processed_at: initialStatus === 'completed' ? callbackDate : null,
      },
      invoice: {
        id: 'subscription-invoice-tag-71',
        tenant_id: 'tenant-tag-67',
        total_amount: 7319,
        currency: 'UGX',
        status: initialStatus === 'completed' ? 'paid' : 'pending',
        paid_at: initialStatus === 'completed' ? callbackDate : null,
      },
      paymentTransitions: initialStatus === 'completed' ? 1 : 0,
      invoiceTransitions: initialStatus === 'completed' ? 1 : 0,
    };

    const raw = jest.fn(async (query: { strings?: readonly string[] }) => {
      const sql = query.strings?.join('?') ?? '';
      if (
        sql.includes('FROM public.subscription_payments AS payment') &&
        sql.includes('FOR UPDATE')
      ) {
        return [{ ...state.payment }];
      }
      if (
        sql.includes('FROM public.subscription_invoices AS invoice') &&
        sql.includes('FOR UPDATE OF invoice')
      ) {
        return [
          {
            ...state.invoice,
            total_amount: '7319.00',
            line_items: null,
          },
        ];
      }
      if (sql.includes('SELECT NOT EXISTS')) return [{ exact: true }];
      if (sql.includes('SELECT COALESCE(sum(completed.amount)')) {
        return [{ amount: '0.00' }];
      }
      if (sql.includes('UPDATE public.subscription_invoices AS invoice')) {
        Object.assign(state.invoice, {
          status: 'paid',
          paid_at: new Date('2026-08-14T10:01:00.000Z'),
        });
        state.invoiceTransitions += 1;
        return [{ id: state.invoice.id }];
      }
      if (sql.includes('UPDATE public.subscription_payments AS payment')) {
        Object.assign(state.payment, {
          status: 'completed',
          processed_at: new Date('2026-08-14T10:01:00.000Z'),
        });
        state.paymentTransitions += 1;
        return [{ id: state.payment.id }];
      }
      throw new Error(`Unexpected subscription settlement query: ${sql}`);
    });
    const tx = {
      $queryRaw: raw,
      subscription_payments: {
        updateMany: jest.fn(async ({ where, data }: any) => {
          if (
            where.id !== state.payment.id ||
            where.tenant_id !== state.payment.tenant_id ||
            where.status !== state.payment.status
          ) {
            return { count: 0 };
          }
          Object.assign(state.payment, data);
          state.paymentTransitions += 1;
          return { count: 1 };
        }),
        aggregate: jest.fn(async () => ({
          _sum: {
            amount:
              state.payment.status === 'completed'
                ? state.payment.amount
                : null,
          },
        })),
      },
      subscription_invoices: {
        findFirst: jest.fn(async ({ where }: any) =>
          where.id === state.invoice.id &&
          where.tenant_id === state.invoice.tenant_id
            ? { ...state.invoice }
            : null,
        ),
        updateMany: jest.fn(async ({ where, data }: any) => {
          if (
            where.id !== state.invoice.id ||
            where.tenant_id !== state.invoice.tenant_id
          ) {
            return { count: 0 };
          }
          Object.assign(state.invoice, data);
          state.invoiceTransitions += 1;
          return { count: 1 };
        }),
      },
    };
    const findMany = jest.fn(async ({ where }: any) => {
      if (state.payment.status !== where.status) return [];
      if (where.id?.notIn?.includes(state.payment.id)) return [];
      return [{ ...state.payment }];
    });
    const prisma = {
      subscription_payments: {
        findMany,
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn((work: (client: unknown) => unknown) => work(tx)),
    };
    return { state, prisma, tx, findMany, raw };
  }

  let fetchMock: jest.MockedFunction<typeof fetch>;

  beforeEach(() => {
    fetchMock = jest.fn();
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: fetchMock,
      writable: true,
    });
    jest.clearAllMocks();
  });

  afterEach(() => jest.restoreAllMocks());

  it('exchanges the API user/key for OAuth and authenticates the status query', async () => {
    authenticatedMtn(fetchMock);
    const service = new PaymentProviderQueryService(config);

    await expect(
      service.queryMtnStatus('mtn-reference-tag-59'),
    ).resolves.toMatchObject({
      status: 'completed',
      provider: 'mtn',
      provider_reference: 'mtn-reference-tag-59',
      provider_amount: '7319.00',
      provider_currency: 'UGX',
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'https://sandbox.momodeveloper.mtn.com/collection/token/',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(
            'mtn-api-user-tag-41:mtn-api-key-tag-43',
          ).toString('base64')}`,
          'Ocp-Apim-Subscription-Key': 'mtn-subscription-tag-47',
        },
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining(
        '/collection/v1_0/requesttopay/mtn-reference-tag-59',
      ),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer mtn-oauth-token-tag-53',
          'Ocp-Apim-Subscription-Key': 'mtn-subscription-tag-47',
          'X-Target-Environment': 'sandbox',
        }),
      }),
    );
  });

  it('routes a pending mtn_momo row to the MTN status query (global and tenant config)', async () => {
    authenticatedMtn(fetchMock);
    const service = new PaymentProviderQueryService(config);

    await expect(
      service.queryProviderStatus('mtn_momo', 'mtn-reference-tag-59'),
    ).resolves.toMatchObject({
      status: 'completed',
      provider: 'mtn',
      provider_reference: 'mtn-reference-tag-59',
    });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining(
        '/collection/v1_0/requesttopay/mtn-reference-tag-59',
      ),
      expect.anything(),
    );

    fetchMock.mockClear();
    authenticatedMtn(fetchMock);
    await expect(
      service.queryProviderStatus('mtn_momo', 'mtn-reference-tag-59', {
        is_enabled: true,
        api_user: values.MTN_API_USER,
        api_key: values.MTN_API_KEY,
        subscription_key: values.MTN_SUBSCRIPTION_KEY,
        target_environment: 'sandbox',
      }),
    ).resolves.toMatchObject({
      status: 'completed',
      provider: 'mtn',
      provider_reference: 'mtn-reference-tag-59',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('recovers a missed MTN callback into tagged persisted state exactly once', async () => {
    authenticatedMtn(fetchMock);
    const service = new PaymentProviderQueryService(config);
    const ledger = subscriptionLedger('pending');
    const olderThan = new Date('2026-08-14T10:00:00.000Z');

    await reconcileStaleSubscriptionPayments(
      ledger.prisma as never,
      service,
      new Logger('mtn-recovery-tag-73'),
      olderThan,
    );

    expect(ledger.state.payment).toEqual(
      expect.objectContaining({
        id: 'subscription-payment-tag-61',
        status: 'completed',
        processed_at: expect.any(Date),
      }),
    );
    expect(ledger.state.invoice).toEqual(
      expect.objectContaining({
        id: 'subscription-invoice-tag-71',
        status: 'paid',
        paid_at: expect.any(Date),
      }),
    );
    expect(ledger.state.paymentTransitions).toBe(1);
    expect(ledger.state.invoiceTransitions).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await reconcileStaleSubscriptionPayments(
      ledger.prisma as never,
      service,
      new Logger('mtn-second-poll-tag-79'),
      olderThan,
    );

    expect(ledger.state.paymentTransitions).toBe(1);
    expect(ledger.state.invoiceTransitions).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('polling after a successful callback does not query or double-apply', async () => {
    const service = new PaymentProviderQueryService(config);
    const ledger = subscriptionLedger('completed');

    await reconcileStaleSubscriptionPayments(
      ledger.prisma as never,
      service,
      new Logger('mtn-callback-preservation-tag-83'),
      new Date('2026-08-14T10:00:00.000Z'),
    );

    expect(ledger.state.payment).toEqual(
      expect.objectContaining({
        id: 'subscription-payment-tag-61',
        status: 'completed',
        processed_at: new Date('2026-08-14T09:41:00.000Z'),
      }),
    );
    expect(ledger.state.invoice).toEqual(
      expect.objectContaining({
        id: 'subscription-invoice-tag-71',
        status: 'paid',
        paid_at: new Date('2026-08-14T09:41:00.000Z'),
      }),
    );
    expect(ledger.state.paymentTransitions).toBe(1);
    expect(ledger.state.invoiceTransitions).toBe(1);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(ledger.tx.subscription_payments.updateMany).not.toHaveBeenCalled();
    expect(ledger.tx.subscription_invoices.updateMany).not.toHaveBeenCalled();
  });
});
