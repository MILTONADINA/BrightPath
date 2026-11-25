import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import * as policyHelper from './finance-writeoff-policy.helper';
import * as headroomHelper from './finance-writeoff-headroom.helper';
import {
  assertWriteoffProfileApproved,
  assertWriteoffWithinPolicy,
} from './finance-writeoff-policy.helper';
import {
  assertSettledBasis,
  assertWriteoffAdmissible,
  type LockedWriteoffObligation,
} from './finance-writeoff-headroom.helper';
import {
  approveWriteoff,
  prepareWriteoff,
} from './finance-writeoff-write.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const INVOICE = '44444444-4444-4444-8444-444444444444';
const PREPARER = '55555555-5555-4555-8555-555555555555';
const WRITEOFF = '77777777-7777-4777-8777-777777777777';
const INTENT = '88888888-8888-4888-8888-888888888888';
const leaf = { tenantWide: false, organizationIds: [SCHOOL] };
const policy: policyHelper.RecordBoundaryWriteoffPolicy = {
  policyVersionId: '99999999-9999-4999-8999-999999999999',
  thresholdByCurrency: { KES: '2000.00' },
  noticeAppealDecided: true,
  taxTreatmentDecided: true,
};
const obligation = (
  over: Partial<LockedWriteoffObligation> = {},
): LockedWriteoffObligation => ({
  invoiceId: INVOICE,
  studentId: 'student-1',
  organizationId: SCHOOL,
  currency: 'KES',
  totalAmount: new Prisma.Decimal('8000.00'),
  amountPaid: new Prisma.Decimal('3000.00'),
  status: 'partial',
  ...over,
});
const codeOf = (fn: () => unknown): ErrorCode | undefined => {
  try {
    fn();
  } catch (e) {
    return (e as DomainException).code;
  }
  return undefined;
};
const asyncCodeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (e as DomainException).code;
  }
  return undefined;
};

afterEach(() => jest.restoreAllMocks());

describe('BP-DEBT-WRITEOFF-001 FR-019 a write-off is one exact approved action with separation, threshold, currency and no hidden deletion', () => {
  it('BP-DEBT-WRITEOFF-001 FR-019: without an approved profile and policy, threshold, notice/appeal and tax treatment each refuse', () => {
    expect(codeOf(() => assertWriteoffProfileApproved())).toBe(
      ErrorCode.FINANCE_WRITEOFF_NOT_APPROVED,
    );
    const one = new Prisma.Decimal('1.00');
    for (const p of [
      null,
      { ...policy, noticeAppealDecided: false },
      { ...policy, taxTreatmentDecided: false },
    ]) {
      expect(codeOf(() => assertWriteoffWithinPolicy(p, 'KES', one))).toBe(
        ErrorCode.FINANCE_WRITEOFF_NOT_APPROVED,
      );
    }
  });

  it('BP-DEBT-WRITEOFF-001 FR-019: the threshold is exact per currency and an unlisted currency is never converted', () => {
    const at = new Prisma.Decimal('2000.00');
    expect(
      codeOf(() => assertWriteoffWithinPolicy(policy, 'KES', at)),
    ).toBeUndefined();
    expect(
      codeOf(() =>
        assertWriteoffWithinPolicy(
          policy,
          'KES',
          new Prisma.Decimal('2000.01'),
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_NOT_APPROVED);
    expect(codeOf(() => assertWriteoffWithinPolicy(policy, 'USD', at))).toBe(
      ErrorCode.FINANCE_WRITEOFF_NOT_APPROVED,
    );
  });

  it('BP-DEBT-WRITEOFF-001 FR-019: excess over headroom, a currency mismatch and a concurrent payment are all refused', () => {
    const headroom = new Prisma.Decimal('5000.00');
    expect(
      codeOf(() =>
        assertWriteoffAdmissible(
          obligation(),
          'KES',
          new Prisma.Decimal('5000.01'),
          headroom,
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_EXCEEDS_HEADROOM);
    expect(
      codeOf(() =>
        assertWriteoffAdmissible(
          obligation(),
          'USD',
          new Prisma.Decimal('1.00'),
          headroom,
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_CURRENCY_MISMATCH);
    expect(
      codeOf(() =>
        assertSettledBasis(obligation(), new Prisma.Decimal('2999.99'), null),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_CONCURRENT_PAYMENT);
  });

  it('BP-DEBT-WRITEOFF-001 FR-019: preparing appends one fact with its audit and never rewrites the invoice or its receipts', async () => {
    jest
      .spyOn(headroomHelper, 'lockWriteoffObligation')
      .mockResolvedValue(obligation());
    jest
      .spyOn(headroomHelper, 'writeoffHeadroom')
      .mockResolvedValue(new Prisma.Decimal('5000.00'));
    jest
      .spyOn(policyHelper, 'resolveApprovedWriteoffPolicy')
      .mockResolvedValue(policy);
    const tx = {
      finance_writeoffs: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(({ data }) => ({
          ...data,
          id: WRITEOFF,
          prepared_at: new Date('2026-11-12T00:00:00Z'),
        })),
      },
      finance_writeoff_approvals: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      invoices: { update: jest.fn(), updateMany: jest.fn() },
      payments: { update: jest.fn(), updateMany: jest.fn() },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    const view = await prepareWriteoff(tx as never, PREPARER, TENANT, leaf, {
      intent_id: INTENT,
      invoice_id: INVOICE,
      amount: '1200.00',
      currency: 'KES',
      expected_amount_paid: '3000.00',
      reason: 'Hardship',
    });
    expect(view).toMatchObject({ state: 'PREPARED', amount: '1200.00' });
    expect(tx.finance_writeoffs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      currency: 'KES',
      prepared_by: PREPARER,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'FINANCE_WRITEOFF_PREPARE',
    );
    for (const w of [
      tx.invoices.update,
      tx.invoices.updateMany,
      tx.payments.update,
      tx.payments.updateMany,
    ]) {
      expect(w).not.toHaveBeenCalled();
    }
  });

  it('BP-DEBT-WRITEOFF-001 FR-019: the preparer cannot approve their own write-off', async () => {
    const tx = {
      finance_writeoffs: {
        findFirst: jest.fn().mockResolvedValue({
          id: WRITEOFF,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          invoice_id: INVOICE,
          currency: 'KES',
          amount: new Prisma.Decimal('1200.00'),
          prepared_by: PREPARER,
        }),
      },
      finance_writeoff_approvals: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      audit_logs: { create: jest.fn() },
    };
    expect(
      await asyncCodeOf(
        approveWriteoff(tx as never, PREPARER, TENANT, leaf, WRITEOFF, {
          intent_id: INTENT,
        }),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_SEPARATION_REQUIRED);
    expect(tx.finance_writeoff_approvals.create).not.toHaveBeenCalled();
  });
});
