import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { PaymentCleanupService } from './payment-cleanup.service';
import { PaymentCleanupCoreService } from './payment-cleanup-core.service';
import { PaymentCleanupResolverService } from './payment-cleanup-resolver.service';
import { PaymentProviderQueryService } from './payment-provider-query.service';
import { PrismaService } from '../prisma/prisma.service';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
}));
import { ConfigService } from '@nestjs/config';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';

describe('PaymentCleanupService', () => {
  let service: PaymentCleanupService;

  const mockPrismaService = {
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
    payments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      // needs_review now uses a CAS updateMany (status:'pending' guard).
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    subscription_payments: { findMany: jest.fn().mockResolvedValue([]) },
    // logResolution audits the needs_review transition (parity w/ completed/failed).
    payment_history: { create: jest.fn() },
    fee_balances: {
      update: jest.fn(),
    },
  };

  const mockConfigService = {
    get: jest.fn().mockReturnValue(null),
  };
  const mockGatewaySettings = {
    getForTenant: jest.fn(async (_tenantId: string, gateway: string) => {
      if (gateway === 'mpesa') {
        return {
          is_enabled: true,
          consumer_key: mockConfigService.get('MPESA_CONSUMER_KEY'),
          consumer_secret: mockConfigService.get('MPESA_CONSUMER_SECRET'),
          environment: mockConfigService.get('MPESA_ENVIRONMENT', 'sandbox'),
          business_shortcode: mockConfigService.get(
            'MPESA_SHORTCODE',
            '174379',
          ),
          passkey: mockConfigService.get('MPESA_PASSKEY', ''),
        };
      }
      if (gateway === 'mtn') {
        return {
          is_enabled: true,
          api_user: mockConfigService.get('MTN_API_USER'),
          api_key: mockConfigService.get('MTN_API_KEY'),
          subscription_key: mockConfigService.get(
            'MTN_COLLECTION_SUBSCRIPTION_KEY',
          ),
          environment: mockConfigService.get(
            'MTN_TARGET_ENVIRONMENT',
            'sandbox',
          ),
        };
      }
      if (gateway === 'airtel') {
        return {
          is_enabled: true,
          client_id: mockConfigService.get('AIRTEL_CLIENT_ID'),
          client_secret: mockConfigService.get('AIRTEL_CLIENT_SECRET'),
          environment: mockConfigService.get('AIRTEL_ENVIRONMENT', 'sandbox'),
        };
      }
      return null;
    }),
  };

  beforeEach(async () => {
    mockPrismaService.payments.findMany.mockReset();
    mockPrismaService.$queryRaw.mockReset();
    mockPrismaService.payments.findFirst.mockImplementation(
      ({ where }: { where: { id: string; tenant_id: string } }) =>
        Promise.resolve({
          id: where.id,
          tenant_id: where.tenant_id,
          invoice_id: null,
          metadata: {},
        }),
    );
    mockPrismaService.$transaction.mockImplementation(
      (work: (tx: typeof mockPrismaService) => Promise<unknown>) =>
        work(mockPrismaService),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentCleanupService,
        PaymentCleanupCoreService,
        PaymentCleanupResolverService,
        PaymentProviderQueryService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: ConfigService, useValue: mockConfigService },
        {
          provide: FinanceGatewaySettingsService,
          useValue: mockGatewaySettings,
        },
        {
          provide: SubscriptionCacheService,
          useValue: { invalidateTenantCache: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<PaymentCleanupService>(PaymentCleanupService);
    mockPrismaService.$queryRaw.mockImplementation(async () => {
      const implementation =
        mockPrismaService.payments.findMany.getMockImplementation();
      const rows = implementation ? await implementation({}) : [];
      return (rows ?? []).map((row: { id: string }) => ({ id: row.id }));
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleStalePendingPayments', () => {
    it('should process stale payments without errors when none exist', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([]);

      await service.handleStalePendingPayments();

      expect(mockPrismaService.$queryRaw).toHaveBeenCalled();
      expect(mockPrismaService.payments.findMany).not.toHaveBeenCalled();
    });

    it('R64: excludes needs_review payments from the scan (no tail-starvation)', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([]);

      await service.handleStalePendingPayments();

      // needs_review payments stay 'pending' forever (flagged via metadata only);
      // scanning them each run would fill the seen-set and starve fresh payments.
      const query = mockPrismaService.$queryRaw.mock.calls[0][0];
      expect(query.strings.join('?')).toContain(
        "COALESCE(payment.metadata->>'needs_review', 'false') <> 'true'",
      );
    });

    it('should mark payments as needs_review after 5 retries', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([
        {
          id: 'pay-1',
          tenant_id: 't1',
          payment_reference: 'ref-1',
          payment_method: 'mpesa',
          created_at: new Date('2026-01-01'),
          metadata: { cleanup_retries: 5 },
          invoice_id: null,
          amount: 100,
        },
      ]);
      mockPrismaService.payments.update.mockResolvedValue({});

      await service.handleStalePendingPayments();

      // CAS on a still-'pending' payment, but the flag is metadata-ONLY:
      // chk_payments_status has no 'needs_review', so writing it as a status
      // would throw 23514 and abort the cron. The exact `data` object (plain,
      // not objectContaining) locks that no `status` key is written at all.
      expect(mockPrismaService.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'pay-1',
            tenant_id: 't1',
            payment_method: 'mpesa',
            payment_reference: 'ref-1',
            status: 'pending',
          },
          data: {
            metadata: expect.objectContaining({
              needs_review: true,
              review_reason: expect.any(String),
              reviewed_at: null,
              cleanup_retries: 5,
            }),
          },
        }),
      );
      const written = mockPrismaService.payments.updateMany.mock.calls[0][0];
      expect(written.data.status).toBeUndefined();
      expect(written.data.status).not.toBe('needs_review');
      expect(mockPrismaService.payment_history.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ new_status: 'needs_review' }),
        }),
      );
    });

    it('defers an M-Pesa success status that lacks authenticated amount and currency', async () => {
      const stalePayment = {
        id: 'pay-2',
        tenant_id: 't1',
        payment_reference: 'checkout-123',
        payment_method: 'mpesa',
        created_at: new Date('2026-01-01'),
        metadata: { cleanup_retries: 2 },
        invoice_id: 'inv-1',
        amount: 500,
      };
      mockPrismaService.payments.findMany.mockResolvedValue([stalePayment]);

      // Mock fetch for M-Pesa provider
      const mockFetch = jest.fn();
      // Token request
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ access_token: 'test-token' }),
      });
      // STK query - completed
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ ResultCode: '0' }),
      });
      global.fetch = mockFetch;

      mockConfigService.get.mockImplementation(
        (key: string, defaultVal?: string) => {
          const configs: Record<string, string> = {
            MPESA_CONSUMER_KEY: 'test-key',
            MPESA_CONSUMER_SECRET: 'test-secret',
            MPESA_ENVIRONMENT: 'sandbox',
            MPESA_SHORTCODE: '174379',
            MPESA_PASSKEY: 'testpasskey',
          };
          return configs[key] || defaultVal || null;
        },
      );

      // Daraja's status endpoint proves lifecycle state only. It does not
      // authenticate captured amount/currency, so cleanup must keep the row
      // pending instead of crediting money from an incomplete observation.
      const mockTx = {
        payments: {
          findFirst: jest.fn().mockResolvedValue(stalePayment),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        invoices: {
          // re-read returns the POST-increment total: 0 + 500 = 500 of 500.
          findFirst: jest
            .fn()
            .mockResolvedValue({ amount_paid: 500, total_amount: 500 }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb) => cb(mockTx));
      (mockPrismaService as any).payment_history = {
        create: jest.fn().mockResolvedValue({}),
      };

      await service.handleStalePendingPayments();

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(mockTx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'pay-2',
            tenant_id: 't1',
            payment_method: 'mpesa',
            payment_reference: 'checkout-123',
            status: 'pending',
          },
          data: {
            metadata: expect.objectContaining({ cleanup_retries: 3 }),
          },
        }),
      );
      expect(mockTx.invoices.findFirst).not.toHaveBeenCalled();
      expect(mockTx.invoices.updateMany).not.toHaveBeenCalled();
    });

    it('should handle failed provider status', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([
        {
          id: 'pay-3',
          tenant_id: 't1',
          payment_reference: 'ref-fail',
          payment_method: 'mpesa',
          created_at: new Date('2026-01-01'),
          metadata: { cleanup_retries: 1 },
          invoice_id: null,
          amount: 200,
        },
      ]);

      const mockFetch = jest.fn();
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ access_token: 'token' }),
      });
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ ResultCode: '1032' }),
      });
      global.fetch = mockFetch;

      mockConfigService.get.mockImplementation(
        (key: string, defaultVal?: string) => {
          const configs: Record<string, string> = {
            MPESA_CONSUMER_KEY: 'key',
            MPESA_CONSUMER_SECRET: 'secret',
            MPESA_ENVIRONMENT: 'sandbox',
            MPESA_SHORTCODE: '174379',
            MPESA_PASSKEY: 'passkey',
          };
          return configs[key] || defaultVal || null;
        },
      );

      const mockTx = {
        payments: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'pay-3',
            tenant_id: 't1',
            invoice_id: null,
            metadata: { cleanup_retries: 1 },
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          update: jest.fn().mockResolvedValue({}),
        },
        invoices: { update: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb) => cb(mockTx));
      (mockPrismaService as any).payment_history = {
        create: jest.fn().mockResolvedValue({}),
      };

      await service.handleStalePendingPayments();

      expect(mockTx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'failed' }),
        }),
      );
    });

    it('should increment retry count for still-pending provider status', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([
        {
          id: 'pay-4',
          tenant_id: 't1',
          payment_reference: 'ref-pending',
          payment_method: 'mpesa',
          created_at: new Date('2026-01-01'),
          metadata: { cleanup_retries: 0 },
          invoice_id: null,
          amount: 100,
        },
      ]);

      const mockFetch = jest.fn();
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ access_token: 'token' }),
      });
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ ResultCode: '9999' }), // pending/unknown
      });
      global.fetch = mockFetch;

      mockConfigService.get.mockImplementation(
        (key: string, defaultVal?: string) => {
          const configs: Record<string, string> = {
            MPESA_CONSUMER_KEY: 'key',
            MPESA_CONSUMER_SECRET: 'secret',
            MPESA_ENVIRONMENT: 'sandbox',
            MPESA_SHORTCODE: '174379',
            MPESA_PASSKEY: 'passkey',
          };
          return configs[key] || defaultVal || null;
        },
      );

      const mockTx = {
        payments: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'pay-4',
            tenant_id: 't1',
            invoice_id: null,
            metadata: { cleanup_retries: 0 },
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        invoices: { update: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb) => cb(mockTx));

      await service.handleStalePendingPayments();

      expect(mockTx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'pay-4',
            tenant_id: 't1',
            payment_method: 'mpesa',
            payment_reference: 'ref-pending',
            status: 'pending',
          },
          data: expect.objectContaining({
            metadata: expect.objectContaining({ cleanup_retries: 1 }),
          }),
        }),
      );
    });

    it('should handle provider query errors gracefully', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([
        {
          id: 'pay-5',
          tenant_id: 't1',
          payment_reference: 'ref-err',
          payment_method: 'mpesa',
          created_at: new Date('2026-01-01'),
          metadata: {},
          invoice_id: null,
          amount: 100,
        },
      ]);

      global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));
      mockConfigService.get.mockImplementation(
        (key: string, defaultVal?: string) => {
          const configs: Record<string, string> = {
            MPESA_CONSUMER_KEY: 'key',
            MPESA_CONSUMER_SECRET: 'secret',
            MPESA_ENVIRONMENT: 'sandbox',
          };
          return configs[key] || defaultVal || null;
        },
      );

      // No transaction should be needed since nothing to update
      await expect(
        service.handleStalePendingPayments(),
      ).resolves.toBeUndefined();
    });

    it('should skip completed payment when already processed (count=0)', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([
        {
          id: 'pay-race',
          tenant_id: 't1',
          payment_reference: 'ref-race',
          payment_method: 'mpesa',
          created_at: new Date('2026-01-01'),
          metadata: {},
          invoice_id: 'inv-1',
          amount: 100,
        },
      ]);

      const mockFetch = jest.fn();
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ access_token: 'token' }),
      });
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ ResultCode: '0' }),
      });
      global.fetch = mockFetch;

      mockConfigService.get.mockImplementation(
        (key: string, defaultVal?: string) => {
          const configs: Record<string, string> = {
            MPESA_CONSUMER_KEY: 'key',
            MPESA_CONSUMER_SECRET: 'secret',
            MPESA_ENVIRONMENT: 'sandbox',
            MPESA_SHORTCODE: '174379',
            MPESA_PASSKEY: 'passkey',
          };
          return configs[key] || defaultVal || null;
        },
      );

      const mockTx = {
        payments: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'pay-race',
            tenant_id: 't1',
            invoice_id: 'inv-1',
            metadata: {},
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }), // Already processed
          update: jest.fn().mockResolvedValue({}),
        },
        invoices: { updateMany: jest.fn(), findFirst: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb) => cb(mockTx));
      (mockPrismaService as any).payment_history = {
        create: jest.fn().mockResolvedValue({}),
      };

      await service.handleStalePendingPayments();

      // Invoice should NOT be credited since the claim matched 0 rows.
      expect(mockTx.invoices.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('handleStalePendingPayments — backlog batching', () => {
    const makeNeedsReview = (id: string) => ({
      id,
      tenant_id: 't1',
      payment_reference: `ref-${id}`,
      payment_method: 'mpesa',
      created_at: new Date('2026-01-01'),
      metadata: { cleanup_retries: 5 }, // ≥5 → needs_review, no provider call
      invoice_id: null,
      amount: 100,
    });

    it('drains a backlog larger than one batch via repeated findMany calls', async () => {
      // First batch: a full 50 rows → loop must fetch again.
      const fullBatch = Array.from({ length: 50 }, (_, i) =>
        makeNeedsReview(`p-${i}`),
      );
      // Second batch: short (10 rows) → loop stops after processing it.
      const shortBatch = Array.from({ length: 10 }, (_, i) =>
        makeNeedsReview(`q-${i}`),
      );

      mockPrismaService.payments.findMany
        .mockResolvedValueOnce(fullBatch)
        .mockResolvedValueOnce(shortBatch);
      mockPrismaService.$queryRaw
        .mockResolvedValueOnce(fullBatch.map(({ id }) => ({ id })))
        .mockResolvedValueOnce(shortBatch.map(({ id }) => ({ id })));
      mockPrismaService.payments.update.mockResolvedValue({});

      await service.handleStalePendingPayments();

      // Two fetches: full batch forced a second query; short batch ended it.
      expect(mockPrismaService.payments.findMany).toHaveBeenCalledTimes(2);
      // All 60 stale payments were resolved (50 + 10).
      expect(mockPrismaService.payments.updateMany).toHaveBeenCalledTimes(60);
    });

    it('excludes already-seen ids on the second batch to avoid reprocessing', async () => {
      const fullBatch = Array.from({ length: 50 }, (_, i) =>
        makeNeedsReview(`p-${i}`),
      );
      mockPrismaService.payments.findMany
        .mockResolvedValueOnce(fullBatch)
        .mockResolvedValueOnce([]);
      mockPrismaService.$queryRaw
        .mockResolvedValueOnce(fullBatch.map(({ id }) => ({ id })))
        .mockResolvedValueOnce([]);
      mockPrismaService.payments.update.mockResolvedValue({});

      await service.handleStalePendingPayments();

      // Second query must scope out the 50 ids already processed.
      const secondQuery = mockPrismaService.$queryRaw.mock.calls[1][0];
      expect(secondQuery.strings.join('?')).toContain(
        'payment.id::text NOT IN',
      );
      expect(secondQuery.values).toEqual(
        expect.arrayContaining(fullBatch.map((payment) => payment.id)),
      );
    });

    it('stops after a single short batch without a second query', async () => {
      mockPrismaService.payments.findMany.mockResolvedValueOnce([
        makeNeedsReview('only-1'),
      ]);
      mockPrismaService.$queryRaw.mockResolvedValueOnce([{ id: 'only-1' }]);
      mockPrismaService.payments.update.mockResolvedValue({});

      await service.handleStalePendingPayments();

      expect(mockPrismaService.payments.findMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('queryProviderStatus', () => {
    it('should return unknown for null reference', async () => {
      const result = await service.queryProviderStatus('mpesa', null);
      expect(result).toEqual({ status: 'unknown', provider_reference: null });
    });

    it('should return unknown for unrecognized payment method', async () => {
      const result = await service.queryProviderStatus('bitcoin', 'ref-1');
      expect(result).toEqual({
        status: 'unknown',
        provider_reference: 'ref-1',
      });
    });

    it('should route mpesa methods correctly', async () => {
      const mockFetch = jest.fn();
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ access_token: 'token' }),
      });
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ ResultCode: '0' }),
      });
      global.fetch = mockFetch;

      mockConfigService.get.mockImplementation(
        (key: string, defaultVal?: string) => {
          const configs: Record<string, string> = {
            MPESA_CONSUMER_KEY: 'key',
            MPESA_CONSUMER_SECRET: 'secret',
            MPESA_ENVIRONMENT: 'sandbox',
            MPESA_SHORTCODE: '174379',
            MPESA_PASSKEY: 'passkey',
          };
          return configs[key] || defaultVal || null;
        },
      );

      const result = await service.queryProviderStatus('mpesa', 'checkout-123');
      expect(result).toEqual({
        status: 'unknown',
        provider_reference: 'checkout-123',
      });
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should refuse when provider credentials are missing', async () => {
      mockConfigService.get.mockReturnValue(null);

      for (const [method, setting] of [
        ['mpesa', 'MPESA_CONSUMER_KEY'],
        ['mtn', 'MTN_API_USER'],
        ['airtel', 'AIRTEL_CLIENT_ID'],
      ]) {
        await expect(
          service.queryProviderStatus(method, 'ref-1'),
        ).rejects.toThrow(`PROVIDER_NOT_CONFIGURED: ${setting}`);
      }
    });
  });

  describe('queryMpesaStatus', () => {
    it('should return unknown for ResultCode 0 without provider money truth', async () => {
      const mockFetch = jest.fn();
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ access_token: 'token' }),
      });
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ ResultCode: '0' }),
      });
      global.fetch = mockFetch;

      mockConfigService.get.mockImplementation(
        (key: string, defaultVal?: string) => {
          const configs: Record<string, string> = {
            MPESA_CONSUMER_KEY: 'key',
            MPESA_CONSUMER_SECRET: 'secret',
            MPESA_ENVIRONMENT: 'production',
            MPESA_SHORTCODE: '600000',
            MPESA_PASSKEY: 'passkey',
          };
          return configs[key] || defaultVal || null;
        },
      );

      const result = await service.queryMpesaStatus('checkout-abc');

      expect(result).toEqual({
        status: 'unknown',
        provider_reference: 'checkout-abc',
      });
      // Should use production URL
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('api.safaricom.co.ke'),
        expect.anything(),
      );
    });

    it('should return failed for ResultCode 1032', async () => {
      const mockFetch = jest.fn();
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ access_token: 'token' }),
      });
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ ResultCode: '1032' }),
      });
      global.fetch = mockFetch;

      mockConfigService.get.mockImplementation(
        (key: string, defaultVal?: string) => {
          const configs: Record<string, string> = {
            MPESA_CONSUMER_KEY: 'key',
            MPESA_CONSUMER_SECRET: 'secret',
            MPESA_ENVIRONMENT: 'sandbox',
            MPESA_SHORTCODE: '174379',
            MPESA_PASSKEY: 'passkey',
          };
          return configs[key] || defaultVal || null;
        },
      );

      const result = await service.queryMpesaStatus('checkout-xyz');
      expect(result).toEqual({
        status: 'failed',
        provider: 'mpesa',
        provider_reference: 'checkout-xyz',
      });
    });

    it('should refuse when credentials missing', async () => {
      mockConfigService.get.mockReturnValue(null);

      await expect(service.queryMpesaStatus('checkout-abc')).rejects.toThrow(
        'PROVIDER_NOT_CONFIGURED: MPESA_CONSUMER_KEY',
      );
    });
  });

  describe('queryAirtelStatus', () => {
    it('should return completed for TS status', async () => {
      const mockFetch = jest.fn();
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ access_token: 'token' }),
      });
      mockFetch.mockResolvedValueOnce({
        json: () =>
          Promise.resolve({
            data: {
              transaction: {
                id: 'txn-123',
                status: 'TS',
                amount: '25.00',
                currency: 'KES',
              },
            },
          }),
      });
      global.fetch = mockFetch;

      mockConfigService.get.mockImplementation(
        (key: string, defaultVal?: string) => {
          const configs: Record<string, string> = {
            AIRTEL_CLIENT_ID: 'client-id',
            AIRTEL_CLIENT_SECRET: 'client-secret',
            AIRTEL_ENVIRONMENT: 'sandbox',
          };
          return configs[key] || defaultVal || null;
        },
      );

      const result = await service.queryAirtelStatus('txn-123');
      expect(result).toEqual(
        expect.objectContaining({
          status: 'completed',
          provider: 'airtel',
          provider_reference: 'txn-123',
          provider_amount: '25.00',
          provider_currency: 'KES',
        }),
      );
    });

    it('should return failed for TF status', async () => {
      const mockFetch = jest.fn();
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ access_token: 'token' }),
      });
      mockFetch.mockResolvedValueOnce({
        json: () =>
          Promise.resolve({ data: { transaction: { status: 'TF' } } }),
      });
      global.fetch = mockFetch;

      mockConfigService.get.mockImplementation(
        (key: string, defaultVal?: string) => {
          const configs: Record<string, string> = {
            AIRTEL_CLIENT_ID: 'client-id',
            AIRTEL_CLIENT_SECRET: 'client-secret',
            AIRTEL_ENVIRONMENT: 'production',
          };
          return configs[key] || defaultVal || null;
        },
      );

      const result = await service.queryAirtelStatus('txn-456');
      expect(result).toEqual({
        status: 'failed',
        provider: 'airtel',
        provider_reference: 'txn-456',
      });
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('openapi.airtel.africa'),
        expect.anything(),
      );
    });

    it('should return pending for unknown status', async () => {
      const mockFetch = jest.fn();
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ access_token: 'token' }),
      });
      mockFetch.mockResolvedValueOnce({
        json: () =>
          Promise.resolve({ data: { transaction: { status: 'PROCESSING' } } }),
      });
      global.fetch = mockFetch;

      mockConfigService.get.mockImplementation(
        (key: string, defaultVal?: string) => {
          const configs: Record<string, string> = {
            AIRTEL_CLIENT_ID: 'client-id',
            AIRTEL_CLIENT_SECRET: 'client-secret',
            AIRTEL_ENVIRONMENT: 'sandbox',
          };
          return configs[key] || defaultVal || null;
        },
      );

      const result = await service.queryAirtelStatus('txn-789');
      expect(result).toEqual({
        status: 'pending',
        provider_reference: 'txn-789',
      });
    });

    it('should refuse when credentials missing', async () => {
      mockConfigService.get.mockReturnValue(null);

      await expect(service.queryAirtelStatus('txn-123')).rejects.toThrow(
        'PROVIDER_NOT_CONFIGURED: AIRTEL_CLIENT_ID',
      );
    });
  });

  describe('queryMtnStatus', () => {
    it('should refuse when subscription key missing', async () => {
      mockConfigService.get.mockImplementation((key: string) =>
        key === 'MTN_API_USER' || key === 'MTN_API_KEY' ? 'test-value' : null,
      );
      await expect(service.queryMtnStatus('ref-123')).rejects.toThrow(
        'PROVIDER_NOT_CONFIGURED: MTN_SUBSCRIPTION_KEY',
      );
    });

    it('should return completed for SUCCESSFUL status', async () => {
      mockConfigService.get.mockImplementation(
        (key: string, defaultVal?: string) => {
          const configs: Record<string, string> = {
            MTN_COLLECTION_SUBSCRIPTION_KEY: 'test-key',
            MTN_TARGET_ENVIRONMENT: 'sandbox',
            MTN_API_USER: 'test-user',
            MTN_API_KEY: 'test-api-key',
          };
          return configs[key] || defaultVal || null;
        },
      );
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          json: jest.fn().mockResolvedValue({ access_token: 'oauth-token' }),
        })
        .mockResolvedValueOnce({
          json: jest.fn().mockResolvedValue({
            status: 'SUCCESSFUL',
            amount: '1842.75',
            currency: 'UGX',
          }),
        }) as any;

      const result = await service.queryMtnStatus('ref-123');
      expect(result).toEqual(
        expect.objectContaining({
          status: 'completed',
          provider: 'mtn',
          provider_reference: 'ref-123',
          provider_amount: '1842.75',
          provider_currency: 'UGX',
        }),
      );
    });

    it('should return failed for FAILED status', async () => {
      mockConfigService.get.mockImplementation(
        (key: string, defaultVal?: string) => {
          const configs: Record<string, string> = {
            MTN_COLLECTION_SUBSCRIPTION_KEY: 'test-key',
            MTN_TARGET_ENVIRONMENT: 'sandbox',
            MTN_API_USER: 'test-user',
            MTN_API_KEY: 'test-api-key',
          };
          return configs[key] || defaultVal || null;
        },
      );
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          json: jest.fn().mockResolvedValue({ access_token: 'oauth-token' }),
        })
        .mockResolvedValueOnce({
          json: jest.fn().mockResolvedValue({ status: 'FAILED' }),
        }) as any;

      const result = await service.queryMtnStatus('ref-123');
      expect(result).toEqual({
        status: 'failed',
        provider: 'mtn',
        provider_reference: 'ref-123',
      });
    });
  });

  describe('queryProviderStatus — mtn method routing', () => {
    it('should route momo methods to MTN', async () => {
      mockConfigService.get.mockReturnValue(null);
      await expect(
        service.queryProviderStatus('mtn_mobile_money', 'ref-1'),
      ).rejects.toThrow('PROVIDER_NOT_CONFIGURED: MTN_API_USER');
    });

    it('should route airtel methods correctly', async () => {
      mockConfigService.get.mockReturnValue(null);
      await expect(
        service.queryProviderStatus('airtel_money', 'ref-1'),
      ).rejects.toThrow('PROVIDER_NOT_CONFIGURED: AIRTEL_CLIENT_ID');
    });
  });

  describe('handleStalePendingPayments - needs_review', () => {
    it('should flag payments via metadata after 5 retries, never a status write', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([
        {
          id: 'pay-1',
          metadata: { cleanup_retries: 5 },
          payment_method: 'mpesa',
          payment_reference: 'ref-review',
          tenant_id: 't1',
        },
      ]);
      mockPrismaService.payments.updateMany.mockResolvedValue({ count: 1 });
      await service.handleStalePendingPayments();
      expect(mockPrismaService.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'pay-1',
            tenant_id: 't1',
            payment_method: 'mpesa',
            payment_reference: 'ref-review',
            status: 'pending',
          },
          data: {
            metadata: expect.objectContaining({ needs_review: true }),
          },
        }),
      );
    });
  });

  // Locks the CHECK-constraint fix: payments.status is constrained to
  // ('pending','completed','failed','cancelled','refunded','verified') by
  // chk_payments_status — 'needs_review' is out-of-vocab and would throw
  // 23514, aborting the whole stale-payment cleanup cron.
  describe('handleStalePendingPayments — CHECK-safe review flag', () => {
    const stale = (metadata: Record<string, unknown>) => ({
      id: 'pay-chk',
      tenant_id: 't1',
      payment_reference: 'ref-chk',
      payment_method: 'mpesa',
      created_at: new Date('2026-01-01'),
      metadata,
      invoice_id: null,
      amount: 100,
    });

    it('flags a payment past the retry limit via metadata.needs_review WITHOUT writing an out-of-vocab status', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([
        stale({ cleanup_retries: 7 }),
      ]);

      await service.handleStalePendingPayments();

      expect(mockPrismaService.payments.updateMany).toHaveBeenCalledTimes(1);
      const { data } = mockPrismaService.payments.updateMany.mock.calls[0][0];
      // Status must NOT be set to 'needs_review' (or anything else): the row
      // stays 'pending' — 'failed' would mislabel a possibly-paid customer.
      expect(data.status).not.toBe('needs_review');
      expect(data.status).toBeUndefined();
      expect(data.metadata).toEqual(
        expect.objectContaining({
          needs_review: true,
          review_reason: expect.any(String),
          reviewed_at: null,
          cleanup_retries: 5,
        }),
      );
    });

    it('skips an already-flagged payment entirely (no re-flag write, no duplicate audit row)', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([
        stale({
          cleanup_retries: 5,
          needs_review: true,
          review_reason: 'provider status unknown after 5 retries',
          reviewed_at: null,
        }),
      ]);

      await service.handleStalePendingPayments();

      expect(mockPrismaService.payments.updateMany).not.toHaveBeenCalled();
      expect(mockPrismaService.payment_history.create).not.toHaveBeenCalled();
    });
  });

  describe('queryProviderStatus error catch (line 108)', () => {
    it('should log error and continue when queryProviderStatus throws', async () => {
      const origFetch = globalThis.fetch;
      globalThis.fetch = jest
        .fn()
        .mockRejectedValue(new Error('Network error'));

      mockConfigService.get.mockImplementation((key: string) => {
        if (key === 'MPESA_CONSUMER_KEY') return 'test-key';
        if (key === 'MPESA_CONSUMER_SECRET') return 'test-secret';
        if (key === 'MPESA_SHORTCODE') return '174379';
        if (key === 'MPESA_PASSKEY') return 'test-passkey';
        if (key === 'MPESA_ENVIRONMENT') return 'sandbox';
        return null;
      });

      mockPrismaService.payments.findMany.mockResolvedValue([
        {
          id: 'pay-err',
          status: 'pending',
          payment_method: 'mpesa',
          payment_reference: 'ref-123',
          metadata: {},
          created_at: new Date(Date.now() - 3 * 86400000),
        },
      ]);
      mockPrismaService.payments.updateMany.mockClear();

      await service.handleStalePendingPayments();

      // The M-Pesa token request really ran and rejected; the rejection was
      // absorbed and the payment was kept pending with a retry recorded.
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/oauth/v1/generate'),
        expect.anything(),
      );
      expect(mockPrismaService.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'pay-err', status: 'pending' }),
          data: {
            metadata: expect.objectContaining({ cleanup_retries: 1 }),
          },
        }),
      );

      globalThis.fetch = origFetch;
      mockConfigService.get.mockReturnValue(null);
    });
  });

  describe('queryMtnStatus pending return (line 257)', () => {
    it('should return pending when MTN status is neither SUCCESSFUL nor FAILED', async () => {
      mockConfigService.get.mockImplementation((key: string, def?: string) => {
        if (key === 'MTN_COLLECTION_SUBSCRIPTION_KEY') return 'test-sub-key';
        if (key === 'MTN_TARGET_ENVIRONMENT') return def || 'sandbox';
        if (key === 'MTN_API_USER') return 'test-user';
        if (key === 'MTN_API_KEY') return 'test-api-key';
        return def || null;
      });

      const origFetch = globalThis.fetch;
      globalThis.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          json: jest.fn().mockResolvedValue({ access_token: 'oauth-token' }),
        } as any)
        .mockResolvedValueOnce({
          json: jest.fn().mockResolvedValue({ status: 'PENDING' }),
        } as any);

      mockPrismaService.payments.findMany.mockResolvedValue([
        {
          id: 'pay-mtn',
          status: 'pending',
          // 'mtn_mobile_money' is the method the provider query maps to MTN.
          // 'mtn_momo' is not mapped (gatewayName / queryProviderStatus), so
          // a fixture using it never reaches the MTN fetch.
          payment_method: 'mtn_mobile_money',
          payment_reference: 'mtn-ref-123',
          metadata: {},
          created_at: new Date(Date.now() - 3 * 86400000),
        },
      ]);
      mockPrismaService.payments.updateMany.mockClear();

      await service.handleStalePendingPayments();

      // OAuth token exchange, then the status query; PENDING keeps the payment
      // pending and records a retry.
      const fetchMock = globalThis.fetch as jest.Mock;
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[0][0]).toContain('/collection/token/');
      expect(fetchMock.mock.calls[1][0]).toContain(
        '/collection/v1_0/requesttopay/mtn-ref-123',
      );
      expect(mockPrismaService.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'pay-mtn', status: 'pending' }),
          data: {
            metadata: expect.objectContaining({ cleanup_retries: 1 }),
          },
        }),
      );

      globalThis.fetch = origFetch;
      mockConfigService.get.mockReturnValue(null);
    });
  });

  // ===== BRANCH: null metadata, result.count=0, null method, null ResultCode =====
  describe('payment cleanup — null fallbacks', () => {
    it('handles payment with null metadata (|| {} fallback)', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([
        {
          id: 'payment-null-1',
          tenant_id: 't1',
          metadata: null,
          status: 'pending',
          payment_method: null,
          created_at: new Date('2026-01-01'),
        },
      ]);
      await expect(
        service.handleStalePendingPayments(),
      ).resolves.toBeUndefined();
      expect(mockPrismaService.payments.findMany).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
      expect(mockPrismaService.payments.updateMany).not.toHaveBeenCalled();
      expect(mockPrismaService.payment_history.create).not.toHaveBeenCalled();
    });

    it('handles cleanup with zero count result', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([]);
      await expect(
        service.handleStalePendingPayments(),
      ).resolves.toBeUndefined();
      expect(mockPrismaService.$queryRaw).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
      expect(mockPrismaService.payments.updateMany).not.toHaveBeenCalled();
    });

    it('handleStalePendingPayments with null metadata (L57,L70,L71 || arms)', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([
        {
          id: 'payment-null-2',
          tenant_id: 't1',
          metadata: null,
          payment_method: null,
          payment_reference: null,
          invoice_id: 'invoice-1',
          amount: 100,
          created_at: new Date('2026-01-01'),
        },
      ]);
      await expect(
        service.handleStalePendingPayments(),
      ).resolves.toBeUndefined();
      expect(mockPrismaService.payments.findMany).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
      expect(mockPrismaService.payments.updateMany).not.toHaveBeenCalled();
      expect(mockPrismaService.fee_balances.update).not.toHaveBeenCalled();
    });

    it('should log warning when payment was already processed (count=0)', async () => {
      const payment = {
        id: 'payment-race-1',
        tenant_id: 't1',
        metadata: { cleanup_retries: 1 },
        payment_method: 'mpesa',
        payment_reference: 'ref-race-1',
        invoice_id: 'invoice-1',
        amount: 100,
        created_at: new Date('2026-01-01'),
      };
      mockPrismaService.payments.findMany.mockResolvedValue([payment]);
      const tx = {
        payments: {
          findFirst: jest.fn().mockResolvedValue(payment),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
        invoices: { updateMany: jest.fn() },
      };
      mockPrismaService.$transaction.mockImplementationOnce((callback) =>
        callback(tx),
      );
      const provider = jest
        .spyOn(PaymentProviderQueryService.prototype, 'queryProviderStatus')
        .mockResolvedValueOnce({
          status: 'failed',
          provider: 'mpesa',
          provider_reference: 'ref-race-1',
        });
      const warn = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      try {
        await service.handleStalePendingPayments();
        expect(tx.payments.updateMany).toHaveBeenCalledWith({
          where: {
            id: 'payment-race-1',
            tenant_id: 't1',
            payment_method: 'mpesa',
            payment_reference: 'ref-race-1',
            status: 'pending',
          },
          data: {
            status: 'failed',
            metadata: {
              cleanup_retries: 2,
              failed_reason: 'Provider confirmed failure',
              resolved_at: expect.any(String),
            },
          },
        });
        expect(warn).toHaveBeenCalledWith(
          'Payment payment-race-1 — skipped, no longer pending (already processed)',
        );
        expect(tx.invoices.updateMany).not.toHaveBeenCalled();
        expect(mockPrismaService.payment_history.create).not.toHaveBeenCalled();
      } finally {
        provider.mockRestore();
        warn.mockRestore();
      }
    });

    it('treats null payment metadata as zero retries: a still-pending provider status records cleanup_retries 1', async () => {
      mockPrismaService.payments.findMany.mockResolvedValue([
        {
          id: 'pay-null-meta',
          tenant_id: 't1',
          payment_reference: 'ref-pending',
          payment_method: 'mpesa',
          created_at: new Date('2026-01-01'),
          metadata: null,
          invoice_id: null,
          amount: 100,
        },
      ]);
      const mockFetch = jest.fn();
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ access_token: 'token' }),
      });
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ ResultCode: '9999' }),
      });
      global.fetch = mockFetch;
      mockConfigService.get.mockImplementation(
        (key: string, defaultVal?: string) => {
          const configs: Record<string, string> = {
            MPESA_CONSUMER_KEY: 'key',
            MPESA_CONSUMER_SECRET: 'secret',
            MPESA_ENVIRONMENT: 'sandbox',
            MPESA_SHORTCODE: '174379',
            MPESA_PASSKEY: 'passkey',
          };
          return configs[key] || defaultVal || null;
        },
      );
      const tx = {
        payments: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'pay-null-meta',
            tenant_id: 't1',
            invoice_id: null,
            metadata: null,
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
        invoices: { update: jest.fn() },
      };
      Object.assign(mockPrismaService, {
        $transaction: jest.fn((cb) => cb(tx)),
      });

      await service.handleStalePendingPayments();

      expect(tx.payments.updateMany).toHaveBeenCalledTimes(1);
      expect(tx.payments.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'pay-null-meta',
            tenant_id: 't1',
            payment_method: 'mpesa',
            payment_reference: 'ref-pending',
            status: 'pending',
          },
          data: expect.objectContaining({
            metadata: expect.objectContaining({ cleanup_retries: 1 }),
          }),
        }),
      );
      // Still pending: no invoice is touched.
      expect(tx.invoices.update).not.toHaveBeenCalled();
    });
  });

  // ── Branch coverage: uncovered arms ──
  describe('branch coverage — fallback arms', () => {
    it('handleStalePendingPayments completes payment with no invoice_id (L131/L137 falsy ladder)', async () => {
      // Payment has no invoice_id and provider says completed: outer
      // `result.count > 0 && payment.invoice_id` is false because invoice_id
      // is null, then `else if (result.count === 0)` is false because we
      // mocked count = 1, so neither log branch fires (line 137 falsy arm).
      const provider = (service as any).providerQuery as {
        queryProviderStatus: jest.Mock;
      };
      jest
        .spyOn(provider, 'queryProviderStatus')
        .mockResolvedValueOnce('completed');

      mockPrismaService.payments.findMany.mockResolvedValue([
        {
          id: 'p1',
          metadata: { cleanup_retries: 0 },
          payment_method: 'mpesa',
          payment_reference: 'ref',
          amount: 100,
          invoice_id: null,
        },
      ]);
      const updateManyMock = jest.fn().mockResolvedValue({ count: 1 });
      const invoicesUpdate = jest.fn().mockResolvedValue({});
      (mockPrismaService as any).$transaction = jest.fn(async (cb: any) => {
        const tx = {
          payments: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'p1',
              tenant_id: 't1',
              invoice_id: null,
              metadata: { cleanup_retries: 0 },
            }),
            updateMany: updateManyMock,
            update: jest.fn().mockResolvedValue({}),
          },
          invoices: { update: invoicesUpdate },
        };
        return cb(tx);
      });

      await service.handleStalePendingPayments();
      expect(updateManyMock).toHaveBeenCalled();
      // No invoice_id → invoice update NOT triggered
      expect(invoicesUpdate).not.toHaveBeenCalled();
    });

    it('queryProviderStatus with null method (L185 || arm)', async () => {
      const result = await service.queryProviderStatus(null, 'ref');
      expect(result).toEqual({
        status: 'unknown',
        provider_reference: 'ref',
      });
    });

    it('queryMpesaStatus with an undefined ResultCode reports pending, never completed', async () => {
      mockConfigService.get.mockImplementation((key: string, def?: string) => {
        if (key === 'MPESA_CONSUMER_KEY') return 'key';
        if (key === 'MPESA_CONSUMER_SECRET') return 'secret';
        if (key === 'MPESA_ENVIRONMENT') return 'sandbox';
        if (key === 'MPESA_SHORTCODE') return '174379';
        if (key === 'MPESA_PASSKEY') return 'pass';
        return def || null;
      });
      const mockFetch = jest.spyOn(global, 'fetch' as any);
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ access_token: 'tok' }),
      } as any);
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({}),
      } as any);
      const result = await service.queryMpesaStatus('cr1');
      expect(result).toEqual({ status: 'pending', provider_reference: 'cr1' });
      mockFetch.mockRestore();
    });

    it('queryMtnStatus in production: SUCCESSFUL without authenticated amount and currency stays unknown', async () => {
      mockConfigService.get.mockImplementation((key: string, def?: string) => {
        if (key === 'MTN_COLLECTION_SUBSCRIPTION_KEY') return 'sub-key';
        if (key === 'MTN_TARGET_ENVIRONMENT') return 'production';
        if (key === 'MTN_API_USER') return 'test-user';
        if (key === 'MTN_API_KEY') return 'test-api-key';
        return def || null;
      });
      const mockFetch = jest.spyOn(global, 'fetch' as any);
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ access_token: 'oauth-token' }),
      } as any);
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ status: 'SUCCESSFUL' }),
      } as any);
      const result = await service.queryMtnStatus('ref1');
      expect(result).toEqual({ status: 'unknown', provider_reference: 'ref1' });
      expect(result).toBeDefined();
      mockFetch.mockRestore();
    });
  });
});
