/**
 * FR-020 (BP-DEBT-WRITEOFF-001, BP-BLUEPRINT-0269-R05-AC-001): refund, credit,
 * reversal and write-off racing on one settled source never exceed the
 * remaining headroom, and a provider refund timeout stays indeterminate —
 * neither failed (which would release headroom) nor succeeded — and is never
 * reserved or consumed twice.
 */
import { emptyObligationHeadroomTables } from '../../common/testing/empty-obligation-headroom.spec-helper';
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import * as reservationHelper from '../../finance/stripe-refund-reservation.helper';
import {
  INDETERMINATE_PROVIDER_STATUS,
  classifyRefundOutcome,
  mapStripeRefundResult,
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

function reservation(
  replayResult?: reservationHelper.StripeRefundReservation['replayResult'],
) {
  return {
    key: `finance:stripe-refund:${TENANT}:${PAYMENT}:${OPERATION}`,
    tenantId: TENANT,
    record: {} as never,
    ...(replayResult ? { replayResult } : {}),
  };
}

/**
 * Feature 73 FR-018: a refund is its own provider operation and needs an
 * admitting decision before any reservation. These FR-020 tests concern what
 * happens AFTER admission, so the gate admits; each run asserts the refund
 * (not a collection) was the operation admitted.
 */
let gate: { admit: jest.Mock };

beforeEach(() => {
  gate = { admit: jest.fn().mockResolvedValue('decision-refund-1') };
});

async function run(
  provider: RefundProviderAdapter,
  prisma = { $executeRaw: jest.fn().mockResolvedValue(1) },
) {
  const result = await executeStripeRefund({
    providerGate: gate as unknown as FinanceProviderGate,
    prisma: prisma as never,
    tenantId: TENANT,
    paymentId: PAYMENT,
    paymentIntentId: 'pi_sandbox_1',
    currency: 'USD',
    amount: '40.00',
    operationId: OPERATION,
    secretKey: 'sandbox-not-a-key',
    reportError: jest.fn(),
    provider,
  });
  expect(gate.admit).toHaveBeenCalledTimes(1);
  expect(gate.admit).toHaveBeenCalledWith(
    expect.objectContaining({
      tenantId: TENANT,
      rail: 'stripe',
      operation: 'refund',
    }),
  );
  return result;
}

afterEach(() => jest.restoreAllMocks());

describe('FR-020 refund outcome is explicit', () => {
  it('classifies every provider shape into exactly one outcome', () => {
    expect(
      classifyRefundOutcome(
        mapStripeRefundResult({ id: 're_1', status: 'succeeded' }),
      ),
    ).toBe('succeeded');
    expect(
      classifyRefundOutcome(
        mapStripeRefundResult({ id: 're_1', status: 'pending' }),
      ),
    ).toBe('pending');
    expect(
      classifyRefundOutcome(
        mapStripeRefundResult({ id: 're_1', status: 'failed' }),
      ),
    ).toBe('failed');
    // Unreadable responses and unknown statuses are indeterminate, never failed.
    expect(classifyRefundOutcome(mapStripeRefundResult({}))).toBe(
      'indeterminate',
    );
    expect(
      classifyRefundOutcome(
        mapStripeRefundResult({ id: 're_1', status: 'weird' }),
      ),
    ).toBe('indeterminate');
    expect(
      classifyRefundOutcome(reservationHelper.ambiguousStripeRefund(OPERATION)),
    ).toBe('indeterminate');
  });

  it('keeps headroom held for everything except a definitive failure', () => {
    expect(refundOutcomeHoldsHeadroom('indeterminate')).toBe(true);
    expect(refundOutcomeHoldsHeadroom('pending')).toBe(true);
    expect(refundOutcomeHoldsHeadroom('succeeded')).toBe(true);
    expect(refundOutcomeHoldsHeadroom('failed')).toBe(false);
  });
});

describe('FR-020 provider timeout', () => {
  it('stays indeterminate, keeps the reservation without a result and records the state', async () => {
    jest
      .spyOn(reservationHelper, 'reserveStripeRefundOperation')
      .mockResolvedValue(reservation());
    const persist = jest
      .spyOn(reservationHelper, 'persistStripeRefundOperationResult')
      .mockResolvedValue(undefined);
    const provider = {
      issue: jest
        .fn()
        .mockRejectedValue(new Error('timeout of 15000ms exceeded')),
    };
    const prisma = { $executeRaw: jest.fn().mockResolvedValue(1) };

    const result = await run(provider, prisma);

    expect(classifyRefundOutcome(result)).toBe('indeterminate');
    expect(result.status).not.toBe('failed');
    expect(result.success).toBe(false);
    // The reservation is not resolved as failed, so its headroom is not released.
    expect(persist).not.toHaveBeenCalled();
    // An explicit, supplementary indeterminate marker is recorded on the payment.
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(prisma.$executeRaw.mock.calls[0])).toContain(
      INDETERMINATE_PROVIDER_STATUS,
    );
    expect(provider.issue).toHaveBeenCalledTimes(1);
  });

  it('a retry of the same operation never re-POSTs and never reserves headroom again', async () => {
    const reserve = jest
      .spyOn(reservationHelper, 'reserveStripeRefundOperation')
      .mockResolvedValue(
        reservation(reservationHelper.ambiguousStripeRefund(OPERATION)),
      );
    const provider = { issue: jest.fn() };

    const replay = await run(provider);

    expect(classifyRefundOutcome(replay)).toBe('indeterminate');
    expect(provider.issue).not.toHaveBeenCalled();
    expect(reserve).toHaveBeenCalledTimes(1);
  });

  it('a lost commit of the provider result is indeterminate too', async () => {
    jest
      .spyOn(reservationHelper, 'reserveStripeRefundOperation')
      .mockResolvedValue(reservation());
    jest
      .spyOn(reservationHelper, 'persistStripeRefundOperationResult')
      .mockRejectedValue(new Error('connection reset'));
    const provider = {
      issue: jest.fn().mockResolvedValue({
        success: true,
        refund_id: 're_1',
        status: 'completed',
      }),
    };
    expect(classifyRefundOutcome(await run(provider))).toBe('indeterminate');
  });
});

describe('FR-020 racing transitions on one source never exceed headroom', () => {
  const obligation: LockedWriteoffObligation = {
    invoiceId: '44444444-4444-4444-8444-444444444444',
    studentId: 'student-1',
    organizationId: '55555555-5555-4555-8555-555555555555',
    currency: 'KES',
    totalAmount: new Prisma.Decimal('10000.00'),
    amountPaid: new Prisma.Decimal('4000.00'),
    status: 'partial',
  };

  function refusal(fn: () => void): ErrorCode | undefined {
    try {
      fn();
    } catch (error) {
      return (error as DomainException).code;
    }
    return undefined;
  }

  it('computes exact headroom as total − settled − other approved write-offs', async () => {
    const tx = {
      ...emptyObligationHeadroomTables(),
      $queryRaw: jest.fn().mockResolvedValue([{ approved: '5000.00' }]),
    };
    const headroom = await writeoffHeadroom(
      tx as never,
      'tenant',
      obligation,
      'self',
    );
    expect(headroom.toFixed(2)).toBe('1000.00');
    expect(
      refusal(() =>
        assertWriteoffAdmissible(
          obligation,
          'KES',
          new Prisma.Decimal('1000.01'),
          headroom,
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_EXCEEDS_HEADROOM);
    expect(
      refusal(() =>
        assertWriteoffAdmissible(
          obligation,
          'KES',
          new Prisma.Decimal('1000.00'),
          headroom,
        ),
      ),
    ).toBeUndefined();
    const sql = JSON.stringify(tx.$queryRaw.mock.calls[0]);
    expect(sql).toContain('tenant_id');
    expect(sql).toContain('organization_id');
  });

  it('a credit or payment that won the race since preparation refuses the write-off', () => {
    const afterCredit = {
      ...obligation,
      amountPaid: new Prisma.Decimal('9000.00'),
    };
    expect(
      refusal(() =>
        assertSettledBasis(
          afterCredit,
          obligation.amountPaid,
          obligation.totalAmount,
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_CONCURRENT_PAYMENT);
  });

  it('a reversal that reopened the obligation also invalidates the basis', () => {
    const afterReversal = {
      ...obligation,
      amountPaid: new Prisma.Decimal('3000.00'),
    };
    expect(
      refusal(() =>
        assertSettledBasis(
          afterReversal,
          obligation.amountPaid,
          obligation.totalAmount,
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_CONCURRENT_PAYMENT);
  });
});
