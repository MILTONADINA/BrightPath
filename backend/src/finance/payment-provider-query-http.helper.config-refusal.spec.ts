import {
  queryMpesaWithConfig,
  queryMtnWithConfig,
  queryAirtelWithConfig,
  queryStripeWithConfig,
  type ProviderConfig,
} from './payment-provider-query-http.helper';
import { providerEgressGet } from '../common/provider-egress-deadline.helper';

jest.mock('../common/provider-egress-deadline.helper', () => ({
  providerEgressGet: jest.fn(async () => ({
    status: 200,
    ok: true,
    json: async () => ({ status: 'PENDING' }),
    text: async () => '{"status":"PENDING"}',
  })),
}));
const mpesa = {
  consumer_key: 'test-key',
  consumer_secret: 'test-secret',
  shortcode: '000001',
  passkey: 'test-passkey',
  environment: 'sandbox',
};
const mtn = {
  api_user: 'test-user',
  api_key: 'test-key',
  subscription_key: 'test-subscription',
  environment: 'sandbox',
};
const airtel = {
  client_id: 'test-client',
  client_secret: 'test-secret',
  environment: 'sandbox',
};
it.each([
  [
    queryMpesaWithConfig,
    mpesa,
    ['consumer_key', 'consumer_secret', 'shortcode', 'passkey', 'environment'],
  ],
  [
    queryMtnWithConfig,
    mtn,
    ['api_user', 'api_key', 'subscription_key', 'environment'],
  ],
  [
    queryAirtelWithConfig,
    airtel,
    ['client_id', 'client_secret', 'environment'],
  ],
  [queryStripeWithConfig, { secret_key: 'test-secret' }, ['secret_key']],
] satisfies Array<
  [
    (reference: string, config: ProviderConfig) => Promise<unknown>,
    ProviderConfig,
    string[],
  ]
>)(
  'refuses incomplete provider configuration without network I/O',
  async (query, configured, names) => {
    const network = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('network must not run'));
    try {
      for (const name of names)
        for (const value of [undefined, '', '   ']) {
          await expect(
            query('reference-1', { ...configured, [name]: value }),
          ).rejects.toThrow('PROVIDER_NOT_CONFIGURED');
        }
      expect(network).not.toHaveBeenCalled();
    } finally {
      network.mockRestore();
    }
  },
);
it.each(['preview', 'SANDBOX'])(
  'refuses an invalid provider environment %s',
  async (environment) => {
    const network = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('network must not run'));
    try {
      await expect(
        queryMpesaWithConfig('reference-1', { ...mpesa, environment }),
      ).rejects.toThrow('PROVIDER_NOT_CONFIGURED: environment');
      await expect(
        queryMtnWithConfig('reference-1', { ...mtn, environment }),
      ).rejects.toThrow('PROVIDER_NOT_CONFIGURED: target_environment');
      expect(network).not.toHaveBeenCalled();
    } finally {
      network.mockRestore();
    }
  },
);

// The shape FinanceGatewaySettingsService.getForTenant returns for MTN: no
// `environment` key, only the row-derived merchant_environment.
const tenantMtn = {
  api_key: 'test-bearer',
  collection_url: 'https://gateway.example.test/requesttopay',
  currency: 'KES',
  is_enabled: true,
};
it.each(['sandbox', 'production'])(
  'reads the %s merchant environment of a stored tenant gateway',
  async (merchant_environment) => {
    jest.mocked(providerEgressGet).mockClear();
    await queryMtnWithConfig('reference-1', {
      ...tenantMtn,
      merchant_environment,
    });
    expect(providerEgressGet).toHaveBeenCalledWith(
      'https://gateway.example.test/requesttopay/reference-1',
      expect.objectContaining({
        headers: expect.objectContaining({
          'X-Target-Environment': merchant_environment,
        }),
      }),
    );
  },
);
it.each([
  { environment: 'sandbox', is_sandbox: false },
  { environment: 'production', is_sandbox: true },
  { environment: 'sandbox', merchant_environment: 'production' },
  { is_sandbox: true, merchant_environment: 'production' },
])('refuses environment declarations that disagree %p', async (declared) => {
  const network = jest
    .spyOn(globalThis, 'fetch')
    .mockRejectedValue(new Error('network must not run'));
  jest.mocked(providerEgressGet).mockClear();
  try {
    await expect(
      queryMpesaWithConfig('reference-1', {
        ...mpesa,
        environment: undefined,
        ...declared,
      }),
    ).rejects.toThrow('PROVIDER_NOT_CONFIGURED: environment');
    await expect(
      queryMtnWithConfig('reference-1', { ...tenantMtn, ...declared }),
    ).rejects.toThrow('PROVIDER_NOT_CONFIGURED: target_environment');
    expect(network).not.toHaveBeenCalled();
    expect(providerEgressGet).not.toHaveBeenCalled();
  } finally {
    network.mockRestore();
  }
});
