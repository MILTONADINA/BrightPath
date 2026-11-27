/**
 * FR-019 (BP-DEBT-WRITEOFF-001, BP-DEBT-WRITEOFF-AC-001): a write-off is one
 * exact, policy-bound action with preparer/approver separation, reason,
 * threshold, currency and concurrent-payment handling; it prevents excess and
 * hidden deletion and keeps the original receipts attributable.
 */
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import * as policyHelper from './finance-writeoff-policy.helper';
import * as headroomHelper from './finance-writeoff-headroom.helper';
import {
  assertWriteoffProfileApproved,
  assertWriteoffWithinPolicy,
  resolveApprovedWriteoffPolicy,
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
import { RecordBoundaryWriteoffService } from './finance-writeoff.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const SIBLING = '33333333-3333-4333-8333-333333333333';
const INVOICE = '44444444-4444-4444-8444-444444444444';
const PREPARER = '55555555-5555-4555-8555-555555555555';
const APPROVER = '66666666-6666-4666-8666-666666666666';
const WRITEOFF = '77777777-7777-4777-8777-777777777777';
const INTENT = '88888888-8888-4888-8888-888888888888';

const leaf = { tenantWide: false, organizationIds: [SCHOOL] };

const policy: policyHelper.RecordBoundaryWriteoffPolicy = {
  policyVersionId: '99999999-9999-4999-8999-999999999999',
  thresholdByCurrency: { KES: '5000.00' },
  noticeAppealDecided: true,
  taxTreatmentDecided: true,
};

function obligation(
  over: Partial<LockedWriteoffObligation> = {},
): LockedWriteoffObligation {
  return {
    invoiceId: INVOICE,
    studentId: 'student-1',
    organizationId: SCHOOL,
    currency: 'KES',
    totalAmount: new Prisma.Decimal('10000.00'),
    amountPaid: new Prisma.Decimal('4000.00'),
    status: 'partial',
    ...over,
  };
}

function code(fn: () => unknown): ErrorCode | undefined {
  try {
    fn();
  } catch (error) {
    return (error as DomainException).code;
  }
  return undefined;
}

async function asyncCode(p: Promise<unknown>): Promise<ErrorCode | undefined> {
  try {
    await p;
  } catch (error) {
    return (error as DomainException).code;
  }
  return undefined;
}

function writeoffRow(over: Record<string, unknown> = {}) {
  return {
    id: WRITEOFF,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    invoice_id: INVOICE,
    student_id: 'student-1',
    currency: 'KES',
    amount: new Prisma.Decimal('1500.00'),
    reason: 'Hardship',
    policy_version_id: policy.policyVersionId,
    basis_total_amount: new Prisma.Decimal('10000.00'),
    basis_amount_paid: new Prisma.Decimal('4000.00'),
    prepared_by: PREPARER,
    prepared_at: new Date('2026-11-12T00:00:00Z'),
    request_digest: 'x'.repeat(64),
    ...over,
  };
}

function mockTx() {
  return {
    finance_writeoffs: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation(({ data }) => ({
        ...writeoffRow(),
        ...data,
        id: WRITEOFF,
        prepared_at: new Date('2026-11-12T00:00:00Z'),
      })),
    },
    finance_writeoff_approvals: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
    invoices: { update: jest.fn(), updateMany: jest.fn() },
    payments: { update: jest.fn(), updateMany: jest.fn() },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
}

afterEach(() => jest.restoreAllMocks());

describe('FR-019 write-off boundary', () => {
  it('is refused by the release profile before any domain read', async () => {
    const prisma = { $transaction: jest.fn() };
    const service = new RecordBoundaryWriteoffService(prisma as never);
    expect(code(() => assertWriteoffProfileApproved())).toBe(
      ErrorCode.FINANCE_WRITEOFF_NOT_APPROVED,
    );
    expect(
      code(() =>
        service.prepare(PREPARER, TENANT, leaf, {
          intent_id: INTENT,
          invoice_id: INVOICE,
          amount: '1.00',
          currency: 'KES',
          expected_amount_paid: '0.00',
          reason: 'x',
        }),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_NOT_APPROVED);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('has no approved policy, so threshold, notice/appeal and tax treatment refuse', async () => {
    expect(await resolveApprovedWriteoffPolicy(TENANT, SCHOOL)).toBeNull();
    const amount = new Prisma.Decimal('1.00');
    expect(code(() => assertWriteoffWithinPolicy(null, 'KES', amount))).toBe(
      ErrorCode.FINANCE_WRITEOFF_NOT_APPROVED,
    );
    expect(
      code(() =>
        assertWriteoffWithinPolicy(
          { ...policy, noticeAppealDecided: false },
          'KES',
          amount,
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_NOT_APPROVED);
    expect(
      code(() =>
        assertWriteoffWithinPolicy(
          { ...policy, taxTreatmentDecided: false },
          'KES',
          amount,
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_NOT_APPROVED);
  });

  it('applies the threshold per currency and never converts', () => {
    expect(
      code(() =>
        assertWriteoffWithinPolicy(
          policy,
          'KES',
          new Prisma.Decimal('5000.00'),
        ),
      ),
    ).toBeUndefined();
    expect(
      code(() =>
        assertWriteoffWithinPolicy(
          policy,
          'KES',
          new Prisma.Decimal('5000.01'),
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_NOT_APPROVED);
    expect(
      code(() =>
        assertWriteoffWithinPolicy(policy, 'USD', new Prisma.Decimal('1.00')),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_NOT_APPROVED);
  });

  it('refuses excess, a currency mismatch and a non-owing obligation', () => {
    const headroom = new Prisma.Decimal('6000.00');
    expect(
      code(() =>
        assertWriteoffAdmissible(
          obligation(),
          'KES',
          new Prisma.Decimal('6000.01'),
          headroom,
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_EXCEEDS_HEADROOM);
    expect(
      code(() =>
        assertWriteoffAdmissible(
          obligation(),
          'KES',
          new Prisma.Decimal('0.00'),
          headroom,
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_EXCEEDS_HEADROOM);
    expect(
      code(() =>
        assertWriteoffAdmissible(
          obligation(),
          'USD',
          new Prisma.Decimal('1.00'),
          headroom,
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_CURRENCY_MISMATCH);
    expect(
      code(() =>
        assertWriteoffAdmissible(
          obligation({ status: 'cancelled' }),
          'KES',
          new Prisma.Decimal('1.00'),
          headroom,
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_STATE_CONFLICT);
    expect(
      code(() =>
        assertWriteoffAdmissible(
          obligation(),
          'KES',
          new Prisma.Decimal('6000.00'),
          headroom,
        ),
      ),
    ).toBeUndefined();
  });

  it('treats a payment that landed since the basis as a concurrent payment', () => {
    expect(
      code(() =>
        assertSettledBasis(obligation(), new Prisma.Decimal('3999.99'), null),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_CONCURRENT_PAYMENT);
    expect(
      code(() =>
        assertSettledBasis(
          obligation(),
          new Prisma.Decimal('4000.00'),
          new Prisma.Decimal('9000.00'),
        ),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_CONCURRENT_PAYMENT);
    expect(
      code(() =>
        assertSettledBasis(obligation(), new Prisma.Decimal('4000.00'), null),
      ),
    ).toBeUndefined();
  });

  it('prepares one append-only fact with its audit row and never touches the invoice or its receipts', async () => {
    jest
      .spyOn(headroomHelper, 'lockWriteoffObligation')
      .mockResolvedValue(obligation());
    jest
      .spyOn(headroomHelper, 'writeoffHeadroom')
      .mockResolvedValue(new Prisma.Decimal('6000.00'));
    jest
      .spyOn(policyHelper, 'resolveApprovedWriteoffPolicy')
      .mockResolvedValue(policy);
    const tx = mockTx();
    const view = await prepareWriteoff(tx as never, PREPARER, TENANT, leaf, {
      intent_id: INTENT,
      invoice_id: INVOICE,
      amount: '1500.00',
      currency: 'KES',
      expected_amount_paid: '4000.00',
      reason: 'Hardship',
    });
    expect(view.state).toBe('PREPARED');
    expect(view.amount).toBe('1500.00');
    expect(tx.finance_writeoffs.create).toHaveBeenCalledTimes(1);
    const data = tx.finance_writeoffs.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      currency: 'KES',
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'FINANCE_WRITEOFF_PREPARE',
      tenant_id: TENANT,
      school_id: SCHOOL,
    });
    for (const writer of [
      tx.invoices.update,
      tx.invoices.updateMany,
      tx.payments.update,
      tx.payments.updateMany,
    ]) {
      expect(writer).not.toHaveBeenCalled();
    }
  });

  it('refuses approval by the preparer (separation of duties)', async () => {
    const tx = mockTx();
    tx.finance_writeoffs.findFirst.mockResolvedValue(writeoffRow());
    expect(
      await asyncCode(
        approveWriteoff(tx as never, PREPARER, TENANT, leaf, WRITEOFF, {
          intent_id: INTENT,
        }),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_SEPARATION_REQUIRED);
    expect(tx.finance_writeoff_approvals.create).not.toHaveBeenCalled();
  });

  it('refuses a second decision and a write-off in a sibling school (non-disclosing)', async () => {
    const tx = mockTx();
    tx.finance_writeoffs.findFirst.mockResolvedValue(writeoffRow());
    tx.finance_writeoff_approvals.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        approved_by: APPROVER,
        approved_at: new Date(),
      });
    expect(
      await asyncCode(
        approveWriteoff(tx as never, APPROVER, TENANT, leaf, WRITEOFF, {
          intent_id: INTENT,
        }),
      ),
    ).toBe(ErrorCode.FINANCE_WRITEOFF_STATE_CONFLICT);

    const sibling = mockTx();
    sibling.finance_writeoffs.findFirst.mockResolvedValue(
      writeoffRow({ organization_id: SIBLING }),
    );
    expect(
      await asyncCode(
        approveWriteoff(sibling as never, APPROVER, TENANT, leaf, WRITEOFF, {
          intent_id: INTENT,
        }),
      ),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
    // A tenant-wide or group-root grant is not leaf authority.
    expect(
      await asyncCode(
        approveWriteoff(
          tx as never,
          APPROVER,
          TENANT,
          { tenantWide: true, organizationIds: [] },
          WRITEOFF,
          {
            intent_id: INTENT,
          },
        ),
      ),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
  });

  it('approves under the lock with a separate principal and an audit row', async () => {
    jest
      .spyOn(headroomHelper, 'lockWriteoffObligation')
      .mockResolvedValue(obligation());
    jest
      .spyOn(headroomHelper, 'writeoffHeadroom')
      .mockResolvedValue(new Prisma.Decimal('6000.00'));
    jest
      .spyOn(policyHelper, 'resolveApprovedWriteoffPolicy')
      .mockResolvedValue(policy);
    const tx = mockTx();
    tx.finance_writeoffs.findFirst.mockResolvedValue(writeoffRow());
    tx.finance_writeoff_approvals.findFirst
      .mockResolvedValueOnce(null) // intent replay
      .mockResolvedValueOnce(null) // already decided?
      .mockResolvedValueOnce({
        approved_by: APPROVER,
        approved_at: new Date(),
      });
    const view = await approveWriteoff(
      tx as never,
      APPROVER,
      TENANT,
      leaf,
      WRITEOFF,
      { intent_id: INTENT },
    );
    expect(view.state).toBe('APPROVED');
    expect(
      tx.finance_writeoff_approvals.create.mock.calls[0][0].data,
    ).toMatchObject({
      prepared_by: PREPARER,
      approved_by: APPROVER,
      organization_id: SCHOOL,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'FINANCE_WRITEOFF_APPROVE',
    );
  });
});
