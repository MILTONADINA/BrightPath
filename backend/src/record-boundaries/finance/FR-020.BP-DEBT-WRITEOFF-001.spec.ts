import { emptyObligationHeadroomTables } from '../../common/testing/empty-obligation-headroom.spec-helper';
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import * as reservationHelper from '../../finance/stripe-refund-reservation.helper';
import {
  INDETERMINATE_PROVIDER_STATUS,
  classifyRefundOutcome,
  refundOutcomeHoldsHeadroom,
  type RefundProviderAdapter,
} from '../../finance/stripe-refund-provider.helper';
import { executeStripeRefund } from '../../finance/stripe-refund-orchestration.helper';
import type { FinanceProviderGate } from '../../finance/finance-provider-decision-gate.helper';
import {
  assertSettledBasis,
  assertWriteoffAdmissible,
  writeoffHeadroom,
  type LockedWriteoffObligation,
} from './finance-writeoff-headroom.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const PAYMENT = '22222222-2222-4222-8222-222222222222';
const OPERATION = '33333333-3333-4333-8333-333333333333';

const refuse = (fn: () => void): ErrorCode | undefined => {
  try {
    fn();
  } catch (e) {
    return (e as DomainException).code;
  }
  return undefined;
};

afterEach(() => jest.restoreAllMocks());

describe('BP-DEBT-WRITEOFF-001 FR-020 racing refund, credit and reversal never exceed headroom and a provider timeout stays indeterminate', () => {
  const obligation: LockedWriteoffObligation = {
    invoiceId: '44444444-4444-4444-8444-444444444444',
    studentId: 'student-1',
    organizationId: '55555555-5555-4555-8555-555555555555',
    currency: 'KES',
    totalAmount: new Prisma.Decimal('6000.00'),
    amountPaid: new Prisma.Decimal('1000.50'),
    status: 'partial',
  };

  it('BP-DEBT-WRITEOFF-001 FR-020: headroom is exact decimal total minus settled minus other approved write-offs and a cent over is refused', async () => {
    const tx = {
      ...emptyObligationHeadroomTables(),
      $queryRaw: jest.fn().mockResolvedValue([{ approved: '1000.25' }]),
    };
    const headroom = await writeoffHeadroom(
      tx as never,
      TENANT,
      obligation,
      'self',
    );
    expect(headroom.toFixed(2)).toBe('3999.25');
    expect(
      refuse(() =>
        assertWriteoffAdmissible(
          obligation,
          'KES',
          new Prisma.Decimal('3999.26'),
          headroom,
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_EXCEEDS_HEADROOM);
    expect(
      refuse(() =>
        assertWriteoffAdmissible(
          obligation,
          'KES',
          new Prisma.Decimal('3999.25'),
          headroom,
        ),
      ),
    ).toBeUndefined();
    const sql = JSON.stringify(tx.$queryRaw.mock.calls[0]);
    expect(sql).toContain('tenant_id');
  });

  it('BP-DEBT-WRITEOFF-001 FR-020: a credit, payment or reversal that raced the preparation basis invalidates the write-off', () => {
    for (const paid of ['5000.00', '500.00']) {
      const raced = { ...obligation, amountPaid: new Prisma.Decimal(paid) };
      expect(
        refuse(() =>
          assertSettledBasis(
            raced,
            obligation.amountPaid,
            obligation.totalAmount,
          ),
        ),
      ).toBe(ErrorCode.FINANCE_WRITEOFF_CONCURRENT_PAYMENT);
    }
  });

  it('BP-DEBT-WRITEOFF-001 FR-020: a provider refund timeout is indeterminate, holds headroom and records no failure', async () => {
    jest
      .spyOn(reservationHelper, 'reserveStripeRefundOperation')
      .mockResolvedValue({
        key: `finance:stripe-refund:${TENANT}:${PAYMENT}:${OPERATION}`,
        tenantId: TENANT,
        record: {} as never,
      });
    const persist = jest
      .spyOn(reservationHelper, 'persistStripeRefundOperationResult')
      .mockResolvedValue(undefined);
    const provider: RefundProviderAdapter = {
      issue: jest
        .fn()
        .mockRejectedValue(new Error('timeout of 15000ms exceeded')),
    };
    const prisma = { $executeRaw: jest.fn().mockResolvedValue(1) };
    const result = await executeStripeRefund({
      providerGate: {
        admit: jest.fn().mockResolvedValue('decision-1'),
      } as unknown as FinanceProviderGate,
      prisma: prisma as never,
      tenantId: TENANT,
      paymentId: PAYMENT,
      paymentIntentId: 'pi_sandbox_1',
      currency: 'USD',
      amount: '40.00',
      operationId: OPERATION,
      secretKey: 'sandbox',
      reportError: jest.fn(),
      provider,
    });
    const outcome = classifyRefundOutcome(result);
    expect(outcome).toBe('indeterminate');
    expect(refundOutcomeHoldsHeadroom(outcome)).toBe(true);
    expect(result.success).toBe(false);
    expect(persist).not.toHaveBeenCalled();
    expect(JSON.stringify(prisma.$executeRaw.mock.calls[0])).toContain(
      INDETERMINATE_PROVIDER_STATUS,
    );
  });
});
