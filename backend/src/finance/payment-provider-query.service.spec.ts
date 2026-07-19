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
});
