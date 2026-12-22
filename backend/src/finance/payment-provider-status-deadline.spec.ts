import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderEgressTimeoutError } from '../common/provider-egress-deadline.helper';
import type { EgressTransport } from './provider-egress.helper';
import { tricklingProvider } from './provider-egress-trickle.spec-helper';
import {
  queryAirtelWithConfig,
  queryMtnWithConfig,
} from './payment-provider-query-http.helper';
import { PaymentProviderQueryService } from './payment-provider-query.service';
import { processStaleFeePaymentBatch } from './payment-cleanup-fee-batch.helper';
import { PaymentCleanupResolverService } from './payment-cleanup-resolver.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';

let wire: ReturnType<typeof tricklingProvider>;
jest.mock('node:https', () => ({
  ...jest.requireActual<typeof import('node:https')>('node:https'),
  request: (...args: Parameters<EgressTransport>) => wire.transport(...args),
}));
jest.mock('node:dns', () => ({
  ...jest.requireActual<typeof import('node:dns')>('node:dns'),
  promises: {
    lookup: () => Promise.resolve([{ address: '93.184.216.34', family: 4 }]),
  },
}));

const cases = [
  { method: 'mtn', query: queryMtnWithConfig },
  { method: 'airtel', query: queryAirtelWithConfig },
];
const config = {
  is_enabled: true,
  environment: 'sandbox',
  collection_url: 'https://provider.example/status',
  api_key: 'deadline-test-bearer',
};

// INV-VERIFY-013: exercise each business call site, not just the shared timer.
describe.each(cases)(
  '$method absolute status deadline',
  ({ method, query }) => {
    beforeEach(() => {
      jest.useFakeTimers();
      wire = tricklingProvider();
    });
    afterEach(() => {
      wire.cleanup();
      jest.restoreAllMocks();
      jest.useRealTimers();
    });

    async function expire() {
      await jest.advanceTimersByTimeAsync(7999);
      expect(wire.chunks).toHaveBeenCalledTimes(7);
      expect(wire.inactivity).not.toHaveBeenCalled();
      expect(wire.destroyed).toHaveLength(0);
      expect(wire.calls[0].timeout).toBe(8000);
      await jest.advanceTimersByTimeAsync(1);
      expect(wire.destroyed).toHaveLength(1);
      expect(wire.destroyed[0]).toBeInstanceOf(ProviderEgressTimeoutError);
      expect(jest.getTimerCount()).toBe(0);
    }

    it('aborts a never-ending trickle with the typed timeout and no timer leak', async () => {
      let failure: unknown;
      const pending = query('deadline-reference', config).catch(
        (error: unknown) => {
          failure = error;
        },
      );
      await expire();
      await pending;
      expect(failure).toBe(wire.destroyed[0]);
      expect(failure).toBeInstanceOf(ProviderEgressTimeoutError);
    }, 1900);

    it('keeps the payment pending and the invoice unchanged after indeterminate status', async () => {
      const payment = {
        id: 'deadline-payment',
        tenant_id: 'deadline-tenant',
        payment_reference: 'deadline-reference',
        payment_method: method,
        created_at: new Date('2026-01-01'),
        metadata: {},
        invoice_id: 'deadline-invoice',
        amount: 25,
        currency: 'KES',
        student_id: 'deadline-student',
        guardian_id: null,
        processed_by: null,
        status: 'pending',
      };
      const updateMany = jest.fn().mockResolvedValue({ count: 1 });
      const invoiceUpdate = jest.fn();
      const historyCreate = jest.fn();
      const tx = {
        $queryRaw: jest
          .fn()
          .mockResolvedValueOnce([{ payments: 1 }])
          .mockResolvedValueOnce([
            {
              poisoned_invoice_relation: false,
              poisoned_payment_relation: false,
            },
          ]),
        payments: {
          findFirst: jest.fn().mockResolvedValue(payment),
          updateMany,
        },
        invoices: { updateMany: invoiceUpdate },
      };
      const moduleRef = await Test.createTestingModule({
        providers: [
          PaymentProviderQueryService,
          PaymentCleanupResolverService,
          { provide: ConfigService, useValue: { get: jest.fn() } },
          {
            provide: PrismaService,
            useValue: {
              $transaction: (run: (client: typeof tx) => Promise<unknown>) =>
                run(tx),
              payment_history: { create: historyCreate },
            },
          },
          {
            provide: FinanceGatewaySettingsService,
            useValue: { getForTenant: jest.fn().mockResolvedValue(config) },
          },
        ],
      }).compile();
      const providerQuery = moduleRef.get(PaymentProviderQueryService);
      const observed = jest.spyOn(providerQuery, 'queryProviderStatus');
      const pending = processStaleFeePaymentBatch(
        {
          prisma: moduleRef.get(PrismaService),
          resolver: moduleRef.get(PaymentCleanupResolverService),
          gateways: moduleRef.get(FinanceGatewaySettingsService),
          providerQuery,
          logger: new Logger('DeadlineTest'),
        },
        [payment],
      );
      await expire();
      await pending;
      await expect(observed.mock.results[0].value).resolves.toEqual({
        status: 'unknown',
        provider_reference: 'deadline-reference',
      });
      expect(updateMany).toHaveBeenCalledTimes(1);
      expect(updateMany).toHaveBeenCalledWith({
        where: {
          id: payment.id,
          tenant_id: payment.tenant_id,
          payment_method: method,
          payment_reference: payment.payment_reference,
          status: 'pending',
        },
        data: { metadata: { cleanup_retries: 1 } },
      });
      expect(payment.status).toBe('pending');
      expect(invoiceUpdate).not.toHaveBeenCalled();
      expect(historyCreate).not.toHaveBeenCalled();
      expect(jest.getTimerCount()).toBe(0);
      await moduleRef.close();
    }, 1900);
  },
);
