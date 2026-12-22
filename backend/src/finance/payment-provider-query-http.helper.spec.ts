import {
  queryAirtelWithConfig,
  queryMpesaWithConfig,
  queryMtnWithConfig,
  queryStripeWithConfig,
} from './payment-provider-query-http.helper';

// INV-SEC-081: the pinned, redirect-refusing collection_url transport is
// proven in provider-egress.ssrf.spec.ts; here it is routed to the fetch mock
// so the provider request/response contract stays observable.
jest.mock('./provider-egress.helper', () => ({
  providerEgressGet: (
    url: string,
    init: { headers: Record<string, string> },
  ): Promise<Response> => globalThis.fetch(url, { headers: init.headers }),
}));

const response = (data: Record<string, unknown>, ok = true): Response =>
  ({ ok, json: jest.fn().mockResolvedValue(data) }) as unknown as Response;

describe('payment provider query HTTP helpers', () => {
  const originalFetch = globalThis.fetch;
  let fetchMock: jest.MockedFunction<typeof fetch>;

  beforeEach(() => {
    fetchMock = jest.fn();
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: fetchMock,
      writable: true,
    });
  });

  afterEach(() => {
    if (originalFetch) {
      globalThis.fetch = originalFetch;
    } else {
      Reflect.deleteProperty(globalThis, 'fetch');
    }
  });

  it('treats an unsuccessful M-Pesa token response as unknown', async () => {
    fetchMock.mockResolvedValue(
      response({ access_token: 'must-ignore' }, false),
    );

    await expect(
      queryMpesaWithConfig('checkout-1', {
        environment: 'sandbox',
        consumer_key: 'consumer',
        consumer_secret: 'secret',
        shortcode: '123456',
        passkey: 'passkey',
      }),
    ).resolves.toEqual({
      status: 'unknown',
      provider_reference: 'checkout-1',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('classifies Stripe failures, pending states, and missing configuration', async () => {
    await expect(queryStripeWithConfig('pi-unconfigured', {})).rejects.toThrow(
      'PROVIDER_NOT_CONFIGURED: secret_key',
    );

    fetchMock.mockResolvedValueOnce(response({ status: 'canceled' }));
    await expect(
      queryStripeWithConfig('pi_failure', { secret_key: 'sk_test_exact' }),
    ).resolves.toEqual({
      status: 'failed',
      provider: 'stripe',
      provider_reference: 'pi_failure',
    });

    fetchMock.mockResolvedValueOnce(response({ status: 'processing' }));
    await expect(
      queryStripeWithConfig('pi-pending', { secret_key: 'sk_test_exact' }),
    ).resolves.toEqual({
      status: 'pending',
      provider_reference: 'pi-pending',
    });
    expect(fetchMock.mock.calls[0][0]).toContain('pi_failure');
  });

  it('does not fail a different Stripe intent returned by the provider', async () => {
    fetchMock.mockResolvedValueOnce(
      response({ id: 'pi_other', status: 'canceled' }),
    );
    await expect(
      queryStripeWithConfig('pi_expected', { secret_key: 'sk_test_exact' }),
    ).resolves.toEqual({
      status: 'unknown',
      provider_reference: 'pi_expected',
    });
  });

  it('does not fail a different M-Pesa checkout returned by Daraja', async () => {
    fetchMock
      .mockResolvedValueOnce(response({ access_token: 'daraja-token' }))
      .mockResolvedValueOnce(
        response({ CheckoutRequestID: 'checkout-other', ResultCode: 1 }),
      );
    await expect(
      queryMpesaWithConfig('checkout-expected', {
        environment: 'sandbox',
        consumer_key: 'consumer',
        consumer_secret: 'secret',
        shortcode: '123456',
        passkey: 'passkey',
      }),
    ).resolves.toEqual({
      status: 'unknown',
      provider_reference: 'checkout-expected',
    });
  });

  it('queries a configured Airtel collection endpoint directly', async () => {
    fetchMock.mockResolvedValue(
      response({
        data: {
          transaction: {
            id: 'airtel_reference',
            status: 'TS',
            amount: '25.00',
            currency: 'KES',
          },
        },
      }),
    );

    await expect(
      queryAirtelWithConfig('airtel_reference', {
        collection_url: 'https://airtel.example/status/',
        api_key: 'airtel-key',
      }),
    ).resolves.toMatchObject({
      status: 'completed',
      provider: 'airtel',
      provider_reference: 'airtel_reference',
      provider_amount: '25.00',
      provider_currency: 'KES',
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://airtel.example/status/airtel_reference',
    );
  });

  it('does not attach requested Airtel identity to another returned transaction', async () => {
    fetchMock.mockResolvedValue(
      response({
        data: {
          transaction: {
            id: 'airtel_other_reference',
            status: 'TS',
            amount: '25.00',
            currency: 'KES',
          },
        },
      }),
    );

    await expect(
      queryAirtelWithConfig('airtel_reference', {
        collection_url: 'https://airtel.example/status',
        api_key: 'airtel-key',
      }),
    ).resolves.toEqual({
      status: 'unknown',
      provider_reference: 'airtel_reference',
    });
  });

  it('does not fail an Airtel transaction when the terminal response names another id', async () => {
    fetchMock.mockResolvedValue(
      response({
        data: {
          transaction: { id: 'airtel_other_reference', status: 'TF' },
        },
      }),
    );

    await expect(
      queryAirtelWithConfig('airtel_reference', {
        collection_url: 'https://airtel.example/status',
        api_key: 'airtel-key',
      }),
    ).resolves.toEqual({
      status: 'unknown',
      provider_reference: 'airtel_reference',
    });
  });

  it('preserves an explicitly configured MTN proxy bearer contract', async () => {
    fetchMock.mockResolvedValue(
      response({ status: 'SUCCESSFUL', amount: '73.19', currency: 'UGX' }),
    );

    await expect(
      queryMtnWithConfig('proxy_reference-tag-89', {
        collection_url: 'https://tenant-mtn-proxy.test/requesttopay/',
        api_key: 'proxy-bearer-tag-97',
        environment: 'sandbox',
      }),
    ).resolves.toMatchObject({
      status: 'completed',
      provider: 'mtn',
      provider_reference: 'proxy_reference-tag-89',
      provider_amount: '73.19',
      provider_currency: 'UGX',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://tenant-mtn-proxy.test/requesttopay/proxy_reference-tag-89',
      expect.objectContaining({
        headers: {
          Authorization: 'Bearer proxy-bearer-tag-97',
          'X-Target-Environment': 'sandbox',
        },
      }),
    );
  });

  it('fails closed when the official MTN token exchange returns no bearer', async () => {
    fetchMock.mockResolvedValue(response({ token_type: 'Bearer' }));

    await expect(
      queryMtnWithConfig('mtn-no-token-tag-101', {
        api_user: 'api-user',
        api_key: 'api-key',
        subscription_key: 'subscription-key',
        environment: 'sandbox',
      }),
    ).resolves.toEqual({
      status: 'unknown',
      provider_reference: 'mtn-no-token-tag-101',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fails closed when Airtel OAuth omits an access token', async () => {
    fetchMock.mockResolvedValue(response({ token_type: 'Bearer' }));

    await expect(
      queryAirtelWithConfig('airtel-1', {
        client_id: 'client',
        client_secret: 'secret',
        environment: 'sandbox',
      }),
    ).resolves.toEqual({
      status: 'unknown',
      provider_reference: 'airtel-1',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
