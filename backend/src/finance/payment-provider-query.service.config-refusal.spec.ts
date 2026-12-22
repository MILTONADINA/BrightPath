import { ConfigService } from '@nestjs/config';
import { PaymentProviderQueryService } from './payment-provider-query.service';
import {
  queryMpesaWithConfig,
  queryMtnWithConfig,
  queryAirtelWithConfig,
} from './payment-provider-query-http.helper';

jest.mock('./payment-provider-query-http.helper', () => ({
  queryMpesaWithConfig: jest.fn(async (reference: string) => ({
    status: 'unknown',
    provider_reference: reference,
  })),
  queryMtnWithConfig: jest.fn(async (reference: string) => ({
    status: 'unknown',
    provider_reference: reference,
  })),
  queryAirtelWithConfig: jest.fn(async (reference: string) => ({
    status: 'unknown',
    provider_reference: reference,
  })),
}));
const settings = {
  MPESA_CONSUMER_KEY: 'test-key-1',
  MPESA_CONSUMER_SECRET: 'test-secret-1',
  MPESA_ENVIRONMENT: 'sandbox',
  MPESA_SHORTCODE: '12345',
  MPESA_PASSKEY: 'test-key-2',
  MTN_API_USER: 'test-user',
  MTN_API_KEY: 'test-key-3',
  MTN_SUBSCRIPTION_KEY: 'test-key-4',
  MTN_ENVIRONMENT: 'sandbox',
  AIRTEL_CLIENT_ID: 'test-client',
  AIRTEL_CLIENT_SECRET: 'test-secret-2',
  AIRTEL_ENVIRONMENT: 'sandbox',
};

describe('F-009/F-010 provider configuration refusal and Airtel sibling', () => {
  beforeEach(() => jest.clearAllMocks());
  for (const [method, names] of [
    [
      'mpesa',
      [
        'MPESA_CONSUMER_KEY',
        'MPESA_CONSUMER_SECRET',
        'MPESA_ENVIRONMENT',
        'MPESA_SHORTCODE',
        'MPESA_PASSKEY',
      ],
    ],
    [
      'mtn',
      [
        'MTN_API_USER',
        'MTN_API_KEY',
        'MTN_SUBSCRIPTION_KEY',
        'MTN_ENVIRONMENT',
      ],
    ],
    [
      'airtel',
      ['AIRTEL_CLIENT_ID', 'AIRTEL_CLIENT_SECRET', 'AIRTEL_ENVIRONMENT'],
    ],
  ] as const) {
    for (const name of names) {
      it.each([undefined, '', '  \t'])(
        `${method} refuses missing ${name} (%p) before transport`,
        async (value) => {
          const service = new PaymentProviderQueryService(
            new ConfigService({ ...settings, [name]: value }),
          );
          await expect(
            service.queryProviderStatus(method, 'ref-1'),
          ).rejects.toMatchObject({
            status: 503,
            message: `PROVIDER_NOT_CONFIGURED: ${name}`,
          });
          expect(queryMpesaWithConfig).not.toHaveBeenCalled();
          expect(queryMtnWithConfig).not.toHaveBeenCalled();
          expect(queryAirtelWithConfig).not.toHaveBeenCalled();
        },
      );
    }
    it.each(['', 'bad-route', 'Production'])(
      `${method} refuses invalid environment %p`,
      async (value) => {
        const name = `${method.toUpperCase()}_ENVIRONMENT`;
        const service = new PaymentProviderQueryService(
          new ConfigService({ ...settings, [name]: value }),
        );
        await expect(
          service.queryProviderStatus(method, 'ref-1'),
        ).rejects.toThrow(`PROVIDER_NOT_CONFIGURED: ${name}`);
      },
    );
    it(`${method} preserves a configured unknown outcome, never fabricates settlement`, async () => {
      const service = new PaymentProviderQueryService(
        new ConfigService(settings),
      );
      await expect(
        service.queryProviderStatus(method, 'ref-1'),
      ).resolves.toEqual({ status: 'unknown', provider_reference: 'ref-1' });
    });
  }
  it.each([undefined, '', ' \t '])(
    'F-010 refuses when both environment aliases are missing (%p)',
    async (value) => {
      const service = new PaymentProviderQueryService(
        new ConfigService({
          ...settings,
          MTN_ENVIRONMENT: value,
          MTN_TARGET_ENVIRONMENT: value,
        }),
      );
      await expect(service.queryMtnStatus('ref-1')).rejects.toThrow(
        'PROVIDER_NOT_CONFIGURED: MTN_ENVIRONMENT',
      );
    },
  );
  it('accepts explicitly configured MTN compatibility aliases without a sandbox default', async () => {
    const service = new PaymentProviderQueryService(
      new ConfigService({
        ...settings,
        MTN_ENVIRONMENT: '',
        MTN_SUBSCRIPTION_KEY: '',
        MTN_TARGET_ENVIRONMENT: 'production',
        MTN_COLLECTION_SUBSCRIPTION_KEY: 'test-key-5',
      }),
    );
    await service.queryMtnStatus('ref-1');
    expect(queryMtnWithConfig).toHaveBeenCalledWith('ref-1', {
      api_user: 'test-user',
      api_key: 'test-key-3',
      subscription_key: 'test-key-5',
      environment: 'production',
    });
  });
});
