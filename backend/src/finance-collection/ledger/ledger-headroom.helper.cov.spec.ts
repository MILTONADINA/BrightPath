import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertSamePayer,
  LEDGER_MAX_PENDING_RETURNS,
  loadLedgerObligation,
  loadLedgerSettlement,
  parseUnwindPlan,
  rethrowLedgerConstraint,
  sumUnwindPlan,
} from './ledger-headroom.helper';
import { LEDGER_CLOSED_OBLIGATION_STATUSES } from './ledger.constants';

const scope = { tenantWide: false, organizationIds: ['org-1'] };

describe('loadLedgerObligation guards', () => {
  const invoice = (status: string) => ({
    id: 'inv-1',
    student_id: 'stu-1',
    total_amount: '100.00',
    amount_paid: '0',
    currency: 'KES',
    status,
    students: { organization_id: 'org-1' },
  });
  const args = { tenantId: 'tenant-1', obligationId: 'inv-1', scope };

  it('answers not found for an obligation outside the school scope without further reads', async () => {
    const tx = { invoices: { findFirst: jest.fn().mockResolvedValue(null) } };
    await expect(
      loadLedgerObligation(tx as never, args),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.invoices.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'inv-1',
          tenant_id: 'tenant-1',
          deleted_at: null,
        }),
      }),
    );
  });

  it('refuses value or credit on a closed obligation unless the caller allows closed ones', async () => {
    const closed = LEDGER_CLOSED_OBLIGATION_STATUSES[0];
    const tx = {
      invoices: { findFirst: jest.fn().mockResolvedValue(invoice(closed)) },
    };
    await expect(loadLedgerObligation(tx as never, args)).rejects.toMatchObject(
      {
        code: ErrorCode.FINANCE_OBLIGATION_CLOSED,
      },
    );
  });

  it('answers not found when the learner school is outside the explicit scope', async () => {
    const tx = {
      invoices: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            ...invoice('open'),
            students: { organization_id: 'org-9' },
          }),
      },
    };
    await expect(
      loadLedgerObligation(tx as never, args),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('unwind plans', () => {
  it('keeps only well-formed lines and sums them exactly', () => {
    const plan = [
      { obligation_id: 'a', amount: '10.10' },
      { obligation_id: 'b', amount: '0.20' },
      { obligation_id: 'c', amount: 5 },
      null,
      { amount: '1.00' },
    ];
    expect(parseUnwindPlan(plan)).toHaveLength(2);
    expect(sumUnwindPlan(plan).toString()).toBe('10.3');
    expect(parseUnwindPlan('nope')).toEqual([]);
    expect(sumUnwindPlan(undefined).toString()).toBe('0');
  });
});

describe('settlement pending-return ceiling', () => {
  it('refuses a settlement with more pending refunds or reversals than the ceiling', async () => {
    const sum = { _sum: { amount: null } };
    const tx = {
      collection_settlements: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'set-1',
          organization_id: 'org-1',
          student_id: 'stu-1',
          amount: '50.00',
          currency: 'KES',
          state: 'settled',
          origin: 'manual',
          source_payment_id: null,
        }),
      },
      ledger_allocations: { aggregate: jest.fn().mockResolvedValue(sum) },
      ledger_adjustments: {
        aggregate: jest.fn().mockResolvedValue(sum),
        findMany: jest
          .fn()
          .mockResolvedValue(
            Array.from({ length: LEDGER_MAX_PENDING_RETURNS + 1 }, () => ({
              amount: '1.00',
              unwind_plan: null,
            })),
          ),
      },
      ledger_corrections: {
        aggregate: jest
          .fn()
          .mockResolvedValue({ _sum: { amount_minor: null } }),
      },
    };
    await expect(
      loadLedgerSettlement(tx as never, {
        tenantId: 'tenant-1',
        settlementId: 'set-1',
        scope,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_HEADROOM_EXCEEDED });
    expect(tx.ledger_adjustments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: LEDGER_MAX_PENDING_RETURNS + 1 }),
    );
  });

  it('answers not found for a settlement outside the scope', async () => {
    const tx = {
      collection_settlements: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      loadLedgerSettlement(tx as never, {
        tenantId: 'tenant-1',
        settlementId: 'set-9',
        scope,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('payer and constraint mapping', () => {
  it('treats absent and null payers as equal and refuses a mismatch', () => {
    expect(() => assertSamePayer(null, undefined)).not.toThrow();
    expect(() => assertSamePayer('p-1', 'p-1')).not.toThrow();
    expect(() => assertSamePayer('p-1', null)).toThrow(
      expect.objectContaining({ code: ErrorCode.FINANCE_PAYER_MISMATCH }),
    );
  });

  it.each([
    'headroom exceeded on obligation',
    'non-settled settlement',
    'currency differs',
  ])('maps the trigger message "%s" to a headroom refusal', (message) => {
    expect(() => rethrowLedgerConstraint(new Error(message))).toThrow(
      expect.objectContaining({ code: ErrorCode.FINANCE_HEADROOM_EXCEEDED }),
    );
  });

  it('rethrows any other error unchanged', () => {
    const other = new Error('connection reset');
    expect(() => rethrowLedgerConstraint(other)).toThrow(other);
    expect(() => rethrowLedgerConstraint(undefined)).toThrow();
  });
});
