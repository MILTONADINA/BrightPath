import { InternalServerErrorException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  assertInvoiceBalanceInvariant,
  deriveInvoiceBalanceFromFacts,
  INVOICE_BALANCE_INVARIANT,
} from './invoice-balance-invariant.helper';
import { setLockedInvoiceStatusFromCurrentPaid } from './credit-invoice';
import {
  applyManualSettlement,
  writeSettlementBalance,
} from './invoice-manual-settlement.helper';
import { outstandingOf } from './invoice-correction.helper';
import { approveInvoiceCorrection } from './invoice-correction-decision.helper';
import { createIssuedInvoice } from './fee-policy-invoice-create.helper';
import { updateInvoiceWithPaidCas } from '../financial/invoice-update.helper';

// BP-FINANCE-BALANCE-INVARIANT-001: stored invoices.balance == issued total
// - applied corrections - amount_paid, in the invoice currency, checked inside
// every balance writer's transaction. Each write path is driven against an
// in-memory tx; the `corruptBalanceWrite` variant makes the path persist a
// balance one cent off, which the in-transaction assertion must reject.

jest.mock('../common/organization-scope.helper', () => ({
  ...jest.requireActual('../common/organization-scope.helper'),
  resolveActorRoleRows: jest.fn(async () => []),
  rolesEffectiveInOrganization: jest.fn(() => ['bursar']),
}));

const T = 'tenant-1';
const INV = 'inv-1';
const D = (value: Prisma.Decimal.Value) => new Prisma.Decimal(value);

type Row = Record<string, any>;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (expected === undefined) return true;
    const actual = row[key];
    if (expected === null) return actual === null || actual === undefined;
    if (expected instanceof Prisma.Decimal) {
      return (
        actual !== null &&
        actual !== undefined &&
        new Prisma.Decimal(actual).equals(expected)
      );
    }
    if (typeof expected === 'object') {
      if ('notIn' in expected) return !expected.notIn.includes(actual);
      if ('in' in expected) return expected.in.includes(actual);
      return true;
    }
    return actual === expected;
  });
}

function fakeDb(opts: { corruptBalanceWrite?: boolean } = {}) {
  const invoices: Row[] = [
    {
      id: INV,
      tenant_id: T,
      student_id: 'stu-1',
      organization_id: null,
      currency: 'KES',
      total_amount: D('1000.00'),
      amount_paid: D('0'),
      balance: D('900.00'),
      status: 'pending',
      deleted_at: null,
      due_date: new Date('2026-12-01'),
    },
  ];
  const corrections: Row[] = [
    {
      id: 'corr-1',
      tenant_id: T,
      invoice_id: INV,
      currency: 'KES',
      amount: D('100.00'),
      status: 'applied',
    },
  ];
  const audit: Row[] = [];
  const bump = (value: Prisma.Decimal) =>
    opts.corruptBalanceWrite ? value.plus('0.01') : value;
  const tx = {
    invoices: {
      findFirst: jest.fn(async ({ where }: { where: Row }) => {
        const row = invoices.find((r) => matches(r, where));
        return row ? { ...row } : null;
      }),
      updateMany: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          const row = invoices.find((r) => matches(r, where));
          if (!row) return { count: 0 };
          const next: Row = { ...data };
          if (next.balance !== undefined && next.balance !== null) {
            next.balance = bump(D(next.balance));
          }
          Object.assign(row, next);
          return { count: 1 };
        },
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row: Row = {
          deleted_at: null,
          amount_paid: D(0),
          ...data,
          balance: bump(D(data.balance)),
        };
        invoices.push(row);
        return { ...row };
      }),
    },
    invoice_corrections: {
      findFirst: jest.fn(async ({ where }: { where: Row }) => {
        const row = corrections.find((r) => matches(r, where));
        return row ? { ...row } : null;
      }),
      updateMany: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          const row = corrections.find((r) => matches(r, where));
          if (!row) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        },
      ),
      aggregate: jest.fn(async ({ where }: { where: Row }) => {
        const total = corrections
          .filter((r) => matches(r, where))
          .reduce((sum, r) => sum.plus(r.amount), D(0));
        return { _sum: { amount: total } };
      }),
    },
    invoice_items: {
      createMany: jest.fn(async () => ({ count: 0 })),
    },
    audit_logs: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        audit.push(data);
        return data;
      }),
    },
    // lockAndAssertInvoiceRelations reads: no poisoned relations.
    $queryRaw: jest.fn(async (query: { strings: string[] }) =>
      query.strings.join(' ').includes('locked_invoice AS MATERIALIZED')
        ? [{ invoices: 1n }]
        : [
            {
              poisoned_invoice_relation: false,
              poisoned_payment_relation: false,
            },
          ],
    ),
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  return { tx, prisma, invoices, corrections, audit };
}

async function expectInvariantFailure(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(InternalServerErrorException);
  expect((error as InternalServerErrorException).getResponse()).toEqual(
    expect.objectContaining({ code: INVOICE_BALANCE_INVARIANT }),
  );
  return error as InternalServerErrorException;
}

describe('BP-FINANCE-BALANCE-INVARIANT-001', () => {
  describe('derivation', () => {
    it('derives total - corrections - paid in exact Decimal, invoice currency only', () => {
      const derived = deriveInvoiceBalanceFromFacts({
        total_amount: '1000.10',
        amount_paid: '0.20',
        applied_corrections: '0.10',
      });
      expect(derived.toFixed(2)).toBe('999.80');
      expect(derived).toBeInstanceOf(Prisma.Decimal);
    });

    it('sums only applied corrections in the invoice currency', async () => {
      const { tx } = fakeDb();
      tx.invoice_corrections.aggregate.mockClear();
      await assertInvoiceBalanceInvariant(tx as never, T, INV);
      expect(tx.invoice_corrections.aggregate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: T,
            invoice_id: INV,
            status: 'applied',
            currency: 'KES',
          },
        }),
      );
    });
  });

  describe('assertInvoiceBalanceInvariant', () => {
    it('passes when stored balance equals the derived balance', async () => {
      const { tx } = fakeDb();
      await expect(
        assertInvoiceBalanceInvariant(tx as never, T, INV),
      ).resolves.toBeUndefined();
    });

    it('throws a coded 500 for a drifted row (stored one cent off)', async () => {
      const { tx, invoices } = fakeDb();
      invoices[0].balance = D('900.01');
      const error = await expectInvariantFailure(
        assertInvoiceBalanceInvariant(tx as never, T, INV),
      );
      expect(JSON.stringify(error.getResponse())).not.toContain(INV);
    });

    it('throws for a NULL stored balance', async () => {
      const { tx, invoices } = fakeDb();
      invoices[0].balance = null;
      await expectInvariantFailure(
        assertInvoiceBalanceInvariant(tx as never, T, INV),
      );
    });

    it('throws when the invoice is not visible under the tenant', async () => {
      const { tx } = fakeDb();
      await expectInvariantFailure(
        assertInvoiceBalanceInvariant(tx as never, 'other-tenant', INV),
      );
    });
  });

  describe('write paths', () => {
    it('credit / reversal recompute (setLockedInvoiceStatusFromCurrentPaid) keeps corrections', async () => {
      const { tx, invoices } = fakeDb();
      invoices[0].amount_paid = D('200.00'); // post-increment paid total
      await setLockedInvoiceStatusFromCurrentPaid(tx as never, T, INV);
      expect(invoices[0].balance.toFixed(2)).toBe('700.00');
    });

    it('credit / reversal recompute rolls back on a drifted write', async () => {
      const { tx, invoices } = fakeDb({ corruptBalanceWrite: true });
      invoices[0].amount_paid = D('200.00');
      await expectInvariantFailure(
        setLockedInvoiceStatusFromCurrentPaid(tx as never, T, INV),
      );
    });

    it('manual settlement balance write (writeSettlementBalance)', async () => {
      const { tx, invoices } = fakeDb();
      const invoice = invoices[0];
      const next = applyManualSettlement(
        outstandingOf(invoice as never),
        D('0'),
        D('200.00'),
      );
      await writeSettlementBalance(tx as never, {
        tenantId: T,
        invoice: {
          id: INV,
          status: 'pending',
          amount_paid: D('0'),
          balance: D('900.00'),
        },
        paid: D('0'),
        next,
      });
      expect(invoices[0].balance.toFixed(2)).toBe('700.00');
      expect(invoices[0].amount_paid.toFixed(2)).toBe('200.00');
    });

    it('manual settlement balance write rolls back on a drifted write', async () => {
      const { tx, invoices } = fakeDb({ corruptBalanceWrite: true });
      const next = applyManualSettlement(
        outstandingOf(invoices[0] as never),
        D('0'),
        D('200.00'),
      );
      await expectInvariantFailure(
        writeSettlementBalance(tx as never, {
          tenantId: T,
          invoice: {
            id: INV,
            status: 'pending',
            amount_paid: D('0'),
            balance: D('900.00'),
          },
          paid: D('0'),
          next,
        }),
      );
    });

    it('correction approval writes the post-correction balance', async () => {
      const { prisma, invoices, corrections } = fakeDb();
      // Pre-correction: nothing applied yet, stored balance equals the total.
      corrections[0].status = 'requested';
      corrections[0].requested_by = 'preparer-1';
      corrections[0].base_balance = D('1000.00');
      corrections[0].id = 'corr-2';
      invoices[0].balance = D('1000.00');
      await approveInvoiceCorrection(prisma as never, {
        approverId: 'approver-2',
        correctionId: 'corr-2',
        note: null,
        scope: undefined,
        tenantId: T,
      });
      expect(invoices[0].balance.toFixed(2)).toBe('900.00');
    });

    it('correction approval rolls back on a drifted write', async () => {
      const { prisma, invoices, corrections } = fakeDb({
        corruptBalanceWrite: true,
      });
      corrections[0].status = 'requested';
      corrections[0].requested_by = 'preparer-1';
      corrections[0].base_balance = D('1000.00');
      corrections[0].id = 'corr-2';
      invoices[0].balance = D('1000.00');
      await expectInvariantFailure(
        approveInvoiceCorrection(prisma as never, {
          approverId: 'approver-2',
          correctionId: 'corr-2',
          note: null,
          scope: undefined,
          tenantId: T,
        }),
      );
    });

    it('PATCH amount_paid keeps corrections in the stored balance', async () => {
      const { prisma, invoices } = fakeDb();
      await updateInvoiceWithPaidCas(prisma as never, T, INV, {
        amount_paid: 300,
      });
      expect(invoices[0].amount_paid.toFixed(2)).toBe('300.00');
      expect(invoices[0].balance.toFixed(2)).toBe('600.00');
    });

    it('PATCH amount_paid rolls back on a drifted write', async () => {
      const { prisma } = fakeDb({ corruptBalanceWrite: true });
      await expectInvariantFailure(
        updateInvoiceWithPaidCas(prisma as never, T, INV, { amount_paid: 300 }),
      );
    });

    it('fee-policy invoice issue stores balance == issued total', async () => {
      const { tx, invoices } = fakeDb();
      await createIssuedInvoice(tx as never, {
        userId: 'user-1',
        tenantId: T,
        versionId: 'version-1',
        academicYearId: 'ay-1',
        currency: 'KES',
        issueDate: '2026-11-10',
        dueDate: '2026-12-10',
        lines: [
          {
            fee_structure_id: 'fs-1',
            name: 'Tuition',
            category: 'tuition',
            amount: '500.00',
          },
        ],
        target: { student_id: 'stu-1', organization_id: null },
      });
      expect(invoices).toHaveLength(2);
      expect(invoices[1].balance.toFixed(2)).toBe('500.00');
    });

    it('fee-policy invoice issue rolls back on a drifted write', async () => {
      const { tx } = fakeDb({ corruptBalanceWrite: true });
      await expectInvariantFailure(
        createIssuedInvoice(tx as never, {
          userId: 'user-1',
          tenantId: T,
          versionId: 'version-1',
          academicYearId: 'ay-1',
          currency: 'KES',
          issueDate: '2026-11-10',
          dueDate: '2026-12-10',
          lines: [
            {
              fee_structure_id: 'fs-1',
              name: 'Tuition',
              category: 'tuition',
              amount: '500.00',
            },
          ],
          target: { student_id: 'stu-1', organization_id: null },
        }),
      );
    });
  });
});
