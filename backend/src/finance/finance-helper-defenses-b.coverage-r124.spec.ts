import {
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import type { EncryptionService } from '../common/encryption.service';
import { FinanceBankAccountsService } from './finance-bank-accounts.service';
import { updateInvoice } from './invoice-update.helper';
import { upsertCanonicalMpesaIntegration } from './mpesa-canonical-settings.helper';
import { processStaleFeePaymentBatch } from './payment-cleanup-fee-batch.helper';
import { readOverpaymentCorrectionAllocation } from './payment-overpayment-correction.helper';
import * as providerHttp from './payment-provider-query-http.helper';
import { PaymentProviderQueryService } from './payment-provider-query.service';
import { PaymentsExportQueryService } from './payments-export-query.service';
import { completeOverpaymentReconciliation } from './reconciliation-overpayment-record.helper';
import {
  lockRefundPayment,
  recordManualRefundOnPayment,
} from './refund-payment-state.helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const INVOICE = '20000000-0000-4000-8000-000000000002';
const PAYMENT = '30000000-0000-4000-8000-000000000003';
const tenantWide = { tenantWide: true, organizationIds: [] };

describe('R124 finance helper defensive branches B', () => {
  describe('bank account and invoice compare-and-set writes', () => {
    it('maps all remaining bank patch fields before a missing post-read 404', async () => {
      const tx = {
        bank_accounts: {
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findFirst: jest.fn().mockResolvedValue(null),
        },
      };
      const prisma = {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
        },
        $transaction: jest.fn((work: (client: typeof tx) => unknown) =>
          work(tx),
        ),
      };
      const service = new FinanceBankAccountsService(prisma as never);
      await expect(
        service.update('user-r124', 'bank-r124', {
          bank_name: 'New Bank',
          swift_code: 'SWIFTR124',
          currency: 'USD',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(tx.bank_accounts.updateMany.mock.calls[0][0].data).toEqual(
        expect.objectContaining({
          bank_name: 'New Bank',
          swift_code: 'SWIFTR124',
          currency: 'USD',
        }),
      );
    });

    it('extracts Prisma status-set input and rejects a lost invoice update CAS', async () => {
      const prisma = {
        $queryRaw: jest.fn().mockImplementation((query: Prisma.Sql) =>
          query.text.includes('locked_invoice AS MATERIALIZED')
            ? [{ invoices: 1n }]
            : query.text.includes('AS net_allocated')
              ? [{ obligation_id: INVOICE, net_allocated: '0.00' }]
              : [
                  {
                    poisoned_invoice_relation: false,
                    poisoned_payment_relation: false,
                  },
                ],
        ),
        $transaction: jest.fn((work) => work(prisma)),
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
        },
        invoices: {
          findFirst: jest.fn().mockResolvedValue({
            status: 'draft',
            amount_paid: '0.00',
            total_amount: '100.00',
          }),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      };
      await expect(
        updateInvoice(
          prisma as never,
          'user-r124',
          INVOICE,
          { status: { set: 'pending' } } as never,
          tenantWide,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('M-Pesa canonical settings races', () => {
    const crypto = {
      decrypt: jest.fn().mockReturnValue(
        JSON.stringify({
          consumer_key: 'key',
          consumer_secret: 'secret',
          passkey: 'pass',
          business_shortcode: '174379',
        }),
      ),
      encrypt: jest.fn((value: string) => `enc:${value}`),
    } as unknown as EncryptionService;
    const existing = {
      id: 'mpesa-r124',
      tenant_id: TENANT,
      gateway: 'mpesa',
      settings: { _enc: 'cipher-r124' },
      is_active: true,
      test_mode: true,
      updated_at: new Date('2026-08-25T00:00:00.000Z'),
    };

    it('reports a lost existing-row CAS', async () => {
      const prisma = {
        payment_gateway_settings: {
          findFirst: jest.fn().mockResolvedValue(existing),
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      };
      await expect(
        upsertCanonicalMpesaIntegration(prisma as never, crypto, TENANT, {
          consumer_key: 'key',
        }),
      ).rejects.toThrow('M-Pesa settings changed while you were editing');
    });

    it('INV-TENANCY-001: the existing-row CAS is predicated on the caller tenant', async () => {
      const prisma = {
        payment_gateway_settings: {
          findFirst: jest.fn().mockResolvedValue(existing),
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        },
      };
      await upsertCanonicalMpesaIntegration(prisma as never, crypto, TENANT, {
        consumer_key: 'key',
      });
      expect(prisma.payment_gateway_settings.updateMany).toHaveBeenCalledTimes(
        1,
      );
      expect(
        prisma.payment_gateway_settings.updateMany.mock.calls[0][0].where,
      ).toEqual({
        id: 'mpesa-r124',
        tenant_id: TENANT,
        updated_at: existing.updated_at,
      });
    });

    it('propagates storage failure and maps a create race to conflict', async () => {
      const storageError = new Error('gateway storage offline');
      const base = {
        payment_gateway_settings: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn(),
        },
        mpesa_settings: { findFirst: jest.fn().mockResolvedValue(null) },
      };
      base.payment_gateway_settings.create.mockRejectedValueOnce(storageError);
      await expect(
        upsertCanonicalMpesaIntegration(base as never, crypto, TENANT, {
          consumer_key: 'key',
        }),
      ).rejects.toBe(storageError);
      base.payment_gateway_settings.create.mockRejectedValueOnce({
        code: 'P2002',
      });
      await expect(
        upsertCanonicalMpesaIntegration(base as never, crypto, TENANT, {
          consumer_key: 'key',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('cleanup provider classification', () => {
    const stale = (id: string, method: string) => ({
      id,
      tenant_id: TENANT,
      payment_reference: `reference-${id}`,
      payment_method: method,
      created_at: new Date(),
      metadata: {},
      invoice_id: INVOICE,
      amount: new Prisma.Decimal('10.00'),
      currency: 'USD',
      student_id: 'student-r124',
      guardian_id: null,
      processed_by: null,
    });

    it('queries only exact fee-provider methods and retains failures for retry', async () => {
      const providerQuery = {
        queryProviderStatus: jest
          .fn()
          .mockRejectedValueOnce(new Error('Airtel unavailable'))
          .mockResolvedValueOnce('unknown'),
      };
      const resolver = {
        applyResolutions: jest.fn().mockResolvedValue(undefined),
        logResolution: jest.fn(),
      };
      const gateways = {
        getForTenant: jest.fn().mockResolvedValue({ is_enabled: true }),
      };
      const logger = {
        log: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
      } as unknown as Logger;
      await processStaleFeePaymentBatch(
        {
          prisma: {} as never,
          providerQuery: providerQuery as never,
          resolver: resolver as never,
          gateways: gateways as never,
          logger,
        },
        [stale('airtel-r124', 'airtel'), stale('stripe-r124', 'card')] as never,
      );
      expect(gateways.getForTenant.mock.calls.map((call) => call[1])).toEqual([
        'airtel',
      ]);
      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining('Airtel unavailable'),
      );
      expect(resolver.applyResolutions.mock.calls[0][2]).toHaveLength(2);
    });

    it('classifies authenticated MTN completion while caching Stripe configuration', async () => {
      const providerQuery = {
        queryProviderStatus: jest
          .fn()
          .mockResolvedValueOnce({
            status: 'completed',
            provider: 'mtn',
            provider_reference: 'reference-mtn-r124',
            provider_amount: '10.00',
            provider_currency: 'USD',
            observed_at: '2026-08-27T12:00:00.000Z',
          })
          .mockResolvedValueOnce({
            status: 'pending',
            provider_reference: 'reference-stripe-r124',
          }),
      };
      const resolver = {
        applyResolutions: jest.fn().mockResolvedValue(undefined),
        logResolution: jest.fn(),
      };
      const gateways = {
        getForTenant: jest.fn().mockResolvedValue({ is_enabled: true }),
      };
      const logger = {
        log: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
      } as unknown as Logger;

      await processStaleFeePaymentBatch(
        {
          prisma: {} as never,
          providerQuery: providerQuery as never,
          resolver: resolver as never,
          gateways: gateways as never,
          logger,
        },
        [stale('mtn-r124', 'mtn_mobile_money'), stale('stripe-r124', 'stripe')],
      );

      expect(gateways.getForTenant.mock.calls.map((call) => call[1])).toEqual([
        'mtn',
        'stripe',
      ]);
      expect(resolver.applyResolutions.mock.calls[0][0]).toEqual([
        expect.objectContaining({
          payment: expect.objectContaining({ id: 'mtn-r124' }),
          providerObservation: expect.objectContaining({
            status: 'completed',
            provider: 'mtn',
          }),
        }),
      ]);
      expect(resolver.applyResolutions.mock.calls[0][2]).toEqual([
        expect.objectContaining({
          payment: expect.objectContaining({ id: 'stripe-r124' }),
        }),
      ]);
    });
  });

  describe('overpayment metadata and reconciliation', () => {
    const validMetadata = {
      overpayment_allocation: {
        invoice_id: INVOICE,
        invoice_amount: '80.00',
        credit_note_id: null,
        credit_note_amount: '20.00',
      },
      invoice_allocations: [{ invoice_id: INVOICE, amount: '80.00' }],
    };

    it('rejects nonrecord, incoherent, and incomplete correction allocations', () => {
      expect(() =>
        readOverpaymentCorrectionAllocation(
          { overpayment_allocation: null },
          100,
          INVOICE,
        ),
      ).toThrow(BadRequestException);
      expect(() =>
        readOverpaymentCorrectionAllocation(
          {
            ...validMetadata,
            overpayment_allocation: {
              ...validMetadata.overpayment_allocation,
              invoice_amount: null,
            },
          },
          100,
          INVOICE,
        ),
      ).toThrow(BadRequestException);
      expect(() =>
        readOverpaymentCorrectionAllocation(validMetadata, 99, INVOICE),
      ).toThrow(BadRequestException);
      expect(() =>
        readOverpaymentCorrectionAllocation(
          { ...validMetadata, invoice_allocations: [] },
          100,
          INVOICE,
        ),
      ).toThrow(BadRequestException);
    });

    it('rejects non-cent/nondecimal allocations and a payment changed before completion', async () => {
      const tx = { payments: { findFirst: jest.fn(), updateMany: jest.fn() } };
      const base = {
        payment: { id: PAYMENT, amount: '100.00' },
        tenantId: TENANT,
        invoiceId: INVOICE,
        invoiceAmount: '80.00',
        creditNote: { id: null, amount: '20.00' },
      };
      await expect(
        completeOverpaymentReconciliation(tx as never, {
          ...base,
          payment: { id: PAYMENT, amount: '100.001' },
        }),
      ).rejects.toThrow('inconsistent overpayment allocation');
      await expect(
        completeOverpaymentReconciliation(tx as never, {
          ...base,
          payment: { id: PAYMENT, amount: 'not-money' },
        }),
      ).rejects.toThrow('inconsistent overpayment allocation');
      tx.payments.findFirst.mockResolvedValue(null);
      await expect(
        completeOverpaymentReconciliation(tx as never, base),
      ).rejects.toThrow('changed while reconciliation was completing');
    });

    it('preserves an exact allocation beyond the IEEE minor-unit boundary', async () => {
      const updateMany = jest.fn().mockResolvedValue({ count: 1 });
      const tx = {
        payments: {
          findFirst: jest.fn().mockResolvedValue({ metadata: {} }),
          updateMany,
        },
      };

      await completeOverpaymentReconciliation(tx as never, {
        payment: { id: PAYMENT, amount: '90071992547409.93' },
        tenantId: TENANT,
        invoiceId: INVOICE,
        invoiceAmount: '90071992547409.92',
        creditNote: { id: 'credit-1', amount: '0.01' },
      });

      expect(updateMany.mock.calls[0][0].data.metadata).toMatchObject({
        invoice_allocations: [
          { invoice_id: INVOICE, amount: '90071992547409.92' },
        ],
        overpayment_allocation: {
          invoice_id: INVOICE,
          invoice_amount: '90071992547409.92',
          credit_note_id: 'credit-1',
          credit_note_amount: '0.01',
        },
      });
    });
  });

  describe('refund payment locking and cumulative state', () => {
    it('requires both the row lock and the scoped payment read', async () => {
      const noLock = { $queryRaw: jest.fn().mockResolvedValue([]) };
      await expect(
        lockRefundPayment(noLock as never, TENANT, PAYMENT),
      ).rejects.toBeInstanceOf(NotFoundException);

      const noPayment = {
        $queryRaw: jest.fn().mockResolvedValue([{ id: PAYMENT }]),
        payments: { findFirst: jest.fn().mockResolvedValue(null) },
      };
      await expect(
        lockRefundPayment(noPayment as never, TENANT, PAYMENT),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects inconsistent aggregate totals and a lost payment update CAS', async () => {
      const invalid = {
        refunds: {
          aggregate: jest
            .fn()
            .mockResolvedValue({ _sum: { amount: '150.00' } }),
        },
        payments: { updateMany: jest.fn() },
      };
      const payment = {
        id: PAYMENT,
        amount: '100.00',
        status: 'completed',
        invoice_id: INVOICE,
        metadata: {},
      };
      await expect(
        recordManualRefundOnPayment(invalid as never, TENANT, payment),
      ).rejects.toThrow('Processed refund total is inconsistent');

      const lostCas = {
        refunds: {
          aggregate: jest.fn().mockResolvedValue({ _sum: { amount: '50.00' } }),
        },
        payments: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      };
      await expect(
        recordManualRefundOnPayment(lostCas as never, TENANT, payment),
      ).rejects.toThrow('Payment changed while the refund was being processed');
    });
  });

  describe('provider status and export query edges', () => {
    afterEach(() => jest.restoreAllMocks());

    it('uses Airtel tenant config, preserves unknown methods, and queries global Stripe', async () => {
      jest
        .spyOn(providerHttp, 'queryAirtelWithConfig')
        .mockResolvedValue('completed');
      jest
        .spyOn(providerHttp, 'queryStripeWithConfig')
        .mockResolvedValue('pending');
      const config = {
        get: jest.fn((key: string) =>
          key === 'STRIPE_SECRET_KEY' ? 'sk_global' : undefined,
        ),
      } as unknown as ConfigService;
      const service = new PaymentProviderQueryService(config);
      await expect(
        service.queryProviderStatus('airtel', 'airtel-r124', {
          is_enabled: true,
        }),
      ).resolves.toBe('completed');
      await expect(
        service.queryProviderStatus('cash', 'cash-r124', { is_enabled: true }),
      ).resolves.toEqual({
        status: 'unknown',
        provider_reference: 'cash-r124',
      });
      await expect(
        service.queryProviderStatus('card', 'pi-r124'),
      ).resolves.toBe('pending');
      expect(providerHttp.queryStripeWithConfig).toHaveBeenCalledWith(
        'pi-r124',
        { secret_key: 'sk_global' },
        'platform',
      );
    });

    it('converts provider transport failure to unknown', async () => {
      jest
        .spyOn(providerHttp, 'queryStripeWithConfig')
        .mockRejectedValue(new Error('Stripe unavailable'));
      const service = new PaymentProviderQueryService({
        get: jest.fn().mockReturnValue('sk_global'),
      } as unknown as ConfigService);
      await expect(
        service.queryProviderStatus('stripe', 'pi-r124'),
      ).resolves.toEqual({
        status: 'unknown',
        provider_reference: 'pi-r124',
      });
    });

    it('returns an explicit empty export page without tenant context', async () => {
      const service = new PaymentsExportQueryService({
        profiles: { findUnique: jest.fn().mockResolvedValue(null) },
      } as never);
      await expect(
        service.findPage('user-r124', { limit: 20 } as never, tenantWide),
      ).resolves.toEqual({
        data: [],
        meta: {
          total: 0,
          limit: 20,
          hasMore: false,
          nextCursor: null,
          generation: '00000000000000000000000000000000',
        },
        pagination: 'LIVE_KEYSET',
      });
    });

    it('applies student, status, and method filters before the bounded export read', async () => {
      const prisma = {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
        },
        $queryRaw: jest
          .fn()
          .mockResolvedValue([{ generation: 'generation-r124' }]),
        payments: {
          findMany: jest.fn().mockResolvedValue([]),
          count: jest.fn().mockResolvedValue(0),
        },
        $transaction: jest.fn((callback: (tx: unknown) => Promise<unknown>) =>
          callback(prisma),
        ),
      };
      const service = new PaymentsExportQueryService(prisma as never);
      await service.findPage(
        'user-r124',
        {
          student_id: 'student-r124',
          status: 'pending,failed',
          method: 'stripe',
          limit: 10,
        } as never,
        tenantWide,
      );
      expect(prisma.payments.findMany.mock.calls[0][0].where).toEqual(
        expect.objectContaining({
          student_id: 'student-r124',
          status: { in: ['pending', 'failed'] },
          payment_method: 'stripe',
        }),
      );
    });
  });
});
