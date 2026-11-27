import { ConfigService } from '@nestjs/config';
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { processStaleFeePaymentBatch } from './payment-cleanup-fee-batch.helper';
import { PaymentProviderQueryService } from './payment-provider-query.service';

const TENANT = '10000000-0000-4000-8000-000000000001';
const INVOICE = '20000000-0000-4000-8000-000000000002';

describe('processStaleFeePaymentBatch MTN alias routing', () => {
  const values: Record<string, string> = {
    MTN_API_USER: 'mtn-api-user-tag-101',
    MTN_API_KEY: 'mtn-api-key-tag-103',
    MTN_SUBSCRIPTION_KEY: 'mtn-subscription-tag-107',
    MTN_ENVIRONMENT: 'sandbox',
    MTN_TARGET_ENVIRONMENT: 'sandbox',
  };
  const config = {
    get: jest.fn((key: string, fallback?: unknown) => values[key] ?? fallback),
  } as unknown as ConfigService;

  const response = (data: Record<string, unknown>, ok = true): Response =>
    ({ ok, json: jest.fn().mockResolvedValue(data) }) as unknown as Response;

  const stalePending = (id: string, method: string) => ({
    id,
    tenant_id: TENANT,
    payment_reference: `reference-${id}`,
    payment_method: method,
    created_at: new Date(),
    metadata: {},
    invoice_id: INVOICE,
    amount: new Prisma.Decimal('10.00'),
    currency: 'UGX',
    student_id: 'student-fee-batch',
    guardian_id: null,
    processed_by: null,
  });

  const logger = {
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  } as unknown as Logger;

  let fetchMock: jest.MockedFunction<typeof fetch>;

  beforeEach(() => {
    fetchMock = jest.fn(async (input: string | URL | Request, init) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      if (url.endsWith('/collection/token/')) {
        return response({ access_token: 'mtn-oauth-token-tag-109' });
      }
      if (
        url.includes(
          '/collection/v1_0/requesttopay/reference-mtn-momo-tag-113',
        ) &&
        headers.get('Authorization') === 'Bearer mtn-oauth-token-tag-109'
      ) {
        return response({
          status: 'SUCCESSFUL',
          amount: '10.00',
          currency: 'UGX',
        });
      }
      return response({ error: 'unexpected request' }, false);
    }) as unknown as jest.MockedFunction<typeof fetch>;
    Object.defineProperty(globalThis, 'fetch', {
      configurable: true,
      value: fetchMock,
      writable: true,
    });
    jest.clearAllMocks();
  });

  afterEach(() => jest.restoreAllMocks());

  it('sends a pending mtn_momo row to the MTN fetch with its tenant MTN config', async () => {
    const providerQuery = new PaymentProviderQueryService(config);
    const gateways = {
      getForTenant: jest.fn().mockResolvedValue({
        is_enabled: true,
        api_user: values.MTN_API_USER,
        api_key: values.MTN_API_KEY,
        subscription_key: values.MTN_SUBSCRIPTION_KEY,
        target_environment: 'sandbox',
      }),
    };
    const resolver = {
      applyResolutions: jest.fn().mockResolvedValue(undefined),
      logResolution: jest.fn(),
    };

    await processStaleFeePaymentBatch(
      {
        prisma: {} as never,
        providerQuery: providerQuery as never,
        resolver: resolver as never,
        gateways: gateways as never,
        logger,
      },
      [stalePending('mtn-momo-tag-113', 'mtn_momo')] as never,
    );

    expect(gateways.getForTenant.mock.calls.map((call) => call[1])).toEqual([
      'mtn',
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://sandbox.momodeveloper.mtn.com/collection/token/',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        '/collection/v1_0/requesttopay/reference-mtn-momo-tag-113',
      ),
      expect.anything(),
    );
    expect(resolver.applyResolutions.mock.calls[0][0]).toEqual([
      expect.objectContaining({
        payment: expect.objectContaining({ id: 'mtn-momo-tag-113' }),
        providerObservation: expect.objectContaining({
          status: 'completed',
          provider: 'mtn',
        }),
      }),
    ]);
    expect(resolver.applyResolutions.mock.calls[0][2]).toEqual([]);
  });
});
