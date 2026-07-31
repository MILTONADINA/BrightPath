import { ConfigService } from '@nestjs/config';
import { PaymentProviderQueryService } from './payment-provider-query.service';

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

  it('classifies ResultCode 0 as completed', async () => {
    mockDaraja('0');
    await expect(service.queryMpesaStatus('req-0')).resolves.toBe('completed');
  });

  // Locking test: terminal failure code '1' (insufficient balance) must be
  // 'failed', not 'pending' — otherwise a definitively-failed STK whose webhook
  // never arrives stays 'pending' forever.
  it("classifies terminal ResultCode '1' (insufficient balance) as failed", async () => {
    mockDaraja('1');
    await expect(service.queryMpesaStatus('req-1')).resolves.toBe('failed');
  });

  // Locking test: terminal failure code '2001' (wrong PIN) must be 'failed'.
  it("classifies terminal ResultCode '2001' (wrong PIN) as failed", async () => {
    mockDaraja('2001');
    await expect(service.queryMpesaStatus('req-2001')).resolves.toBe('failed');
  });

  it('leaves an unknown non-zero ResultCode reconcilable (pending)', async () => {
    mockDaraja('500');
    await expect(service.queryMpesaStatus('req-500')).resolves.toBe('pending');
  });

  it('queries Stripe PaymentIntents with the supplied tenant merchant secret', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: 'succeeded' }),
    }) as unknown as typeof fetch;

    await expect(
      (service.queryProviderStatus as any)('stripe', 'pi_tenant_1', {
        is_enabled: true,
        secret_key: 'sk_tenant_1',
      }),
    ).resolves.toBe('completed');
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/payment_intents/pi_tenant_1'),
      expect.objectContaining({
        headers: { Authorization: 'Bearer sk_tenant_1' },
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
    ).resolves.toBe('completed');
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
