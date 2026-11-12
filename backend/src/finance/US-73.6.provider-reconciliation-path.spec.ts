import type { PrismaService } from '../prisma/prisma.service';
import type { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { FinanceGatewayPaymentsService } from './finance-gateway-payments.service';
import { FinanceMomoService } from './finance-momo.service';
import { resolveFinanceTenant } from './finance-tenant-context.helper';
import {
  assertCallerLinkedToInvoiceStudent,
  isValidChargeAmount,
  resolveChargeContext,
  resolveMpesaPaymentStatus,
} from './finance-gateway-invoice.helper';
import {
  findRecentPendingPayment,
  reserveInvoicePaymentAttempt,
} from './pending-payment-idempotency.helper';
import * as momo from './momo-request-to-pay.helper';
import { raiseMomoAndRecordOutcome } from './momo-initiation-outcome.helper';
import { admitPaymentEffect } from './finance-provider-decision-gate.helper';

jest.mock('./finance-tenant-context.helper');
jest.mock('./finance-gateway-invoice.helper');
jest.mock('./pending-payment-idempotency.helper');
jest.mock('./momo-request-to-pay.helper');
jest.mock('./momo-initiation-outcome.helper');
jest.mock('./momo-pending-payment.helper');

/**
 * US-73.6 (BP-GATE-AC-001): evidence loss refuses new effects for one
 * capability, but the least-privileged reconciliation/status path for an
 * already initiated payment stays reachable. Every service below is built
 * WITHOUT a provider gate, which denies every new effect by default; the
 * status and already-pending paths must still answer.
 */

const TENANT = '55555555-5555-4555-8555-555555555555';

describe('US-73.6 reconciliation of an already initiated payment stays available', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(resolveFinanceTenant).mockResolvedValue(TENANT);
  });

  it('M-Pesa status reads never consult the provider gate', async () => {
    jest
      .mocked(resolveMpesaPaymentStatus)
      .mockResolvedValue({ status: 'completed' } as never);
    const service = new FinanceGatewayPaymentsService(
      {} as PrismaService,
      { getForCharge: jest.fn() } as unknown as FinanceGatewaySettingsService,
    );
    await expect(
      service.mpesaStatus('user-1', 'ws_CO_1'),
    ).resolves.toMatchObject({ status: 'completed' });
  });

  describe('MoMo', () => {
    const cfg = {
      is_enabled: true,
      collection_url: 'https://momo.example.test/collection',
      currency: 'UGX',
    };
    const dto = { invoiceId: 'inv-1', phone: '256700000000', amount: '500' };
    let service: FinanceMomoService;

    beforeEach(() => {
      jest.mocked(resolveChargeContext).mockResolvedValue({
        currency: 'ugx',
        balance: '500',
        studentId: 'student-1',
        organizationId: 'org-1',
      } as never);
      jest
        .mocked(assertCallerLinkedToInvoiceStudent)
        .mockResolvedValue(undefined as never);
      jest.mocked(isValidChargeAmount).mockReturnValue(true);
      jest.mocked(momo.resolveMomoSettlementCurrency).mockReturnValue('UGX');
      jest.mocked(momo.isValidMomoSettlementAmount).mockReturnValue(true);
      jest.mocked(momo.matchesMomoCurrency).mockReturnValue(true);
      service = new FinanceMomoService(
        {} as PrismaService,
        {
          getForCharge: jest.fn().mockResolvedValue(cfg),
        } as unknown as FinanceGatewaySettingsService,
      );
    });

    it('an already pending request-to-pay is echoed back without the gate', async () => {
      jest.mocked(findRecentPendingPayment).mockResolvedValue({
        id: 'pay-1',
        payment_reference: 'ref-1',
        currency: 'UGX',
      } as never);
      await expect(service.initiate('user-1', 'mtn', dto)).resolves.toEqual({
        success: true,
        status: 'pending',
        transaction_id: 'ref-1',
        paymentId: 'pay-1',
      });
      expect(raiseMomoAndRecordOutcome).not.toHaveBeenCalled();
    });

    it('a NEW request-to-pay is refused before reservation or provider call', async () => {
      jest.mocked(findRecentPendingPayment).mockResolvedValue(null as never);
      await expect(
        service.initiate('user-1', 'mtn', dto),
      ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
      expect(reserveInvoicePaymentAttempt).not.toHaveBeenCalled();
      expect(raiseMomoAndRecordOutcome).not.toHaveBeenCalled();
    });
  });

  it('a new effect with no gate is denied by default', async () => {
    await expect(
      admitPaymentEffect(undefined, {
        tenantId: TENANT,
        rail: 'mpesa',
        operation: 'collect',
        currency: 'KES',
        config: { business_shortcode: '174379', is_sandbox: true },
      }),
    ).rejects.toMatchObject({ code: 'PROVIDER.OPERATION.NOT_ADMITTED' });
  });
});
