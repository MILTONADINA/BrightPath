import {
  queryAirtelWithConfig,
  queryMpesaWithConfig,
  queryMtnWithConfig,
  queryStripeWithConfig,
} from './payment-provider-query-http.helper';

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
        consumer_key: 'consumer',
        consumer_secret: 'secret',
        shortcode: '123456',
        passkey: 'passkey',
      }),
    ).resolves.toBe('unknown');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('classifies Stripe failures, pending states, and missing configuration', async () => {
    await expect(queryStripeWithConfig('pi-unconfigured', {})).resolves.toBe(
      'unknown',
    );

    fetchMock.mockResolvedValueOnce(response({ status: 'canceled' }));
    await expect(
      queryStripeWithConfig('pi/failure', { secret_key: 'sk_test' }),
    ).resolves.toBe('failed');

    fetchMock.mockResolvedValueOnce(response({ status: 'processing' }));
    await expect(
      queryStripeWithConfig('pi-pending', { secret_key: 'sk_test' }),
    ).resolves.toBe('pending');
    expect(fetchMock.mock.calls[0][0]).toContain('pi%2Ffailure');
  });

  it('queries a configured Airtel collection endpoint directly', async () => {
    fetchMock.mockResolvedValue(
      response({ data: { transaction: { status: 'TS' } } }),
    );

    await expect(
      queryAirtelWithConfig('airtel/reference', {
        collection_url: 'https://airtel.example/status/',
        api_key: 'airtel-key',
      }),
    ).resolves.toBe('completed');
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://airtel.example/status/airtel%2Freference',
    );
  });

  it('preserves an explicitly configured MTN proxy bearer contract', async () => {
    fetchMock.mockResolvedValue(response({ status: 'SUCCESSFUL' }));

    await expect(
      queryMtnWithConfig('proxy/reference-tag-89', {
        collection_url: 'https://tenant-mtn-proxy.test/requesttopay/',
        api_key: 'proxy-bearer-tag-97',
        environment: 'sandbox',
      }),
    ).resolves.toBe('completed');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://tenant-mtn-proxy.test/requesttopay/proxy%2Freference-tag-89',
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
      }),
    ).resolves.toBe('unknown');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fails closed when Airtel OAuth omits an access token', async () => {
    fetchMock.mockResolvedValue(response({ token_type: 'Bearer' }));

    await expect(
      queryAirtelWithConfig('airtel-1', {
        client_id: 'client',
        client_secret: 'secret',
      }),
    ).resolves.toBe('unknown');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
