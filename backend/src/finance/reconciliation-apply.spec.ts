import { ledgerHeadroomMocks } from './ledger-obligation.spec-helper';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  applyPaymentToInvoiceRun,
  completeClaimedPayment,
} from './reconciliation-apply.helper';

// R44: the MANUAL reconcile path (client-supplied paymentId + invoiceId) must
// enforce the same-student and same-currency invariants the create/recredit
// paths and the auto-match engine already enforce.
describe('applyPaymentToInvoiceRun — cross-entity guards (R44)', () => {
  function makeTx(payment: unknown, invoice: unknown) {
    return {
      ...ledgerHeadroomMocks({}),
      $queryRaw: jest.fn().mockImplementation((query) => {
        const sql = query.strings.join(' ');
        if (sql.includes('locked_invoice AS MATERIALIZED')) {
          return [{ invoices: 1n }];
        }
        if (sql.includes('locked_payment AS MATERIALIZED')) {
          return [{ payments: 1n }];
        }
        return [
          {
            poisoned_invoice_relation: false,
            poisoned_payment_relation: false,
          },
        ];
      }),
      payments: {
        findFirst: jest.fn().mockResolvedValue(payment),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      invoices: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            invoice && typeof invoice === 'object'
              ? { students: { organization_id: 'school-1' }, ...invoice }
              : invoice,
          ),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      idempotency_keys: {
        create: jest.fn().mockResolvedValue({}),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    } as never;
  }

  const base = {
    paymentId: 'p1',
    invoiceId: 'inv1',
    amount: 100,
    tenantId: 't1',
  };

  it('404s when the payment is not found', async () => {
    const tx = makeTx(null, { id: 'inv1' });
    await expect(applyPaymentToInvoiceRun(tx, base)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it.each([
    ['pending', 'pending', null],
    ['failed', 'failed', null],
    ['soft-deleted', 'completed', new Date('2026-08-01T00:00:00Z')],
  ])(
    'rejects a %s payment before claiming it or crediting an invoice',
    async (_label, status, deletedAt) => {
      const payment = {
        id: 'p1',
        student_id: 'A',
        currency: 'KES',
        amount: 100,
        status,
        deleted_at: deletedAt,
      };
      const tx = makeTx(payment, {
        id: 'inv1',
        student_id: 'A',
        currency: 'KES',
        total_amount: 100,
        amount_paid: 0,
        status: 'pending',
      }) as {
        payments: { findFirst: jest.Mock; updateMany: jest.Mock };
        invoices: { updateMany: jest.Mock };
      };
      tx.payments.findFirst.mockImplementation(
        ({ where }: { where: { status?: string; deleted_at?: null } }) => {
          if (where.status && where.status !== status) return null;
          if (where.deleted_at === null && deletedAt !== null) return null;
          return payment;
        },
      );

      await expect(
        applyPaymentToInvoiceRun(tx as never, base),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(tx.payments.findFirst).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'p1',
          tenant_id: 't1',
          status: 'completed',
          deleted_at: null,
        }),
      });
      expect(tx.payments.updateMany).not.toHaveBeenCalled();
      expect(tx.invoices.updateMany).not.toHaveBeenCalled();
    },
  );

  it('rejects crediting student A payment onto student B invoice (ledger pollution)', async () => {
    const tx = makeTx(
      { id: 'p1', student_id: 'A', currency: 'USD', amount: 100 },
      {
        id: 'inv1',
        student_id: 'B',
        currency: 'USD',
        total_amount: 100,
        amount_paid: 0,
      },
    );
    await expect(applyPaymentToInvoiceRun(tx, base)).rejects.toThrow(
      /student/i,
    );
    await expect(applyPaymentToInvoiceRun(tx, base)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('rejects a cross-currency manual reconcile (mis-valuation)', async () => {
    const tx = makeTx(
      { id: 'p1', student_id: 'A', currency: 'KES', amount: 100 },
      {
        id: 'inv1',
        student_id: 'A',
        currency: 'USD',
        total_amount: 100,
        amount_paid: 0,
      },
    );
    await expect(applyPaymentToInvoiceRun(tx, base)).rejects.toThrow(
      /currency/i,
    );
  });

  it('FR-009: refuses a null currency instead of treating it as a default', async () => {
    const tx = makeTx(
      { id: 'p1', student_id: 'A', currency: null, amount: 100 },
      {
        id: 'inv1',
        student_id: 'A',
        currency: null,
        total_amount: 100,
        amount_paid: 0,
        status: 'sent',
      },
    );
    await expect(applyPaymentToInvoiceRun(tx, base)).rejects.toMatchObject({
      code: 'FINANCE.CURRENCY.UNRESOLVED',
      status: 422,
    });
    expect(tx.payments.updateMany).not.toHaveBeenCalled();
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('rejects a payment snapshot changed after the auto-match strategy read', async () => {
    const tx = makeTx(
      {
        id: 'p1',
        student_id: 'A',
        currency: 'KES',
        amount: 200,
        status: 'completed',
        deleted_at: null,
      },
      {
        id: 'inv1',
        student_id: 'A',
        currency: 'KES',
        total_amount: 100,
        amount_paid: 0,
        status: 'sent',
      },
    ) as {
      payments: { updateMany: jest.Mock };
      invoices: { updateMany: jest.Mock };
    };
    // The exact CAS models the concurrent correction winning after the stale
    // strategy read: the old amount no longer matches, so zero rows are claimed.
    tx.payments.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      applyPaymentToInvoiceRun(tx as never, {
        ...base,
        expectedPaymentAmount: 100,
        expectedPaymentCurrency: 'KES',
      }),
    ).resolves.toBe(false);
    expect(tx.payments.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        amount: 100,
        currency: 'KES',
      }),
      data: { invoice_id: 'inv1' },
    });
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('still applies only the invoice portion of a stable overpayment snapshot', async () => {
    const tx = makeTx(
      {
        id: 'p1',
        student_id: 'A',
        currency: 'KES',
        amount: 200,
      },
      {
        id: 'inv1',
        student_id: 'A',
        currency: 'KES',
        total_amount: 100,
        amount_paid: 0,
        status: 'sent',
      },
    ) as {
      payments: { updateMany: jest.Mock };
      invoices: { updateMany: jest.Mock };
    };

    const completeStagedGraph = jest.fn().mockResolvedValue(undefined);
    await expect(
      applyPaymentToInvoiceRun(tx as never, {
        ...base,
        amount: 100,
        expectedPaymentAmount: 200,
        expectedPaymentCurrency: 'KES',
        completeStagedGraph,
      }),
    ).resolves.toBe(true);
    expect(completeStagedGraph).toHaveBeenCalledTimes(1);
    expect(tx.payments.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ amount: 200, currency: 'KES' }),
      data: { invoice_id: 'inv1' },
    });
    expect(tx.invoices.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ id: 'inv1', tenant_id: 't1' }),
      // R122: creditInvoice credits with a Prisma.Decimal, never a JS float —
      // money must not round-trip through binary floating point (INV-MONEY).
      data: { amount_paid: { increment: new Prisma.Decimal(100) } },
    });
  });

  it('throws so the payment claim rolls back when the invoice credit loses a terminal-status race', async () => {
    const tx = makeTx(
      { id: 'p1', student_id: 'A', currency: 'USD', amount: 100 },
      {
        id: 'inv1',
        student_id: 'A',
        currency: 'USD',
        total_amount: 100,
        amount_paid: 0,
        status: 'pending',
      },
    ) as {
      payments: { updateMany: jest.Mock };
      invoices: { updateMany: jest.Mock };
    };
    tx.invoices.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      applyPaymentToInvoiceRun(tx as never, base),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.payments.updateMany).toHaveBeenCalledTimes(1);
  });
});

describe('completeClaimedPayment — tenant-scoped terminal CAS', () => {
  const cleanGuardQuery = jest.fn().mockImplementation((query) => {
    const sql = query.strings.join(' ');
    if (sql.includes('locked_invoice AS MATERIALIZED')) {
      return [{ invoices: 1n }];
    }
    if (sql.includes('locked_payment AS MATERIALIZED')) {
      return [{ payments: 1n }];
    }
    return [
      {
        poisoned_invoice_relation: false,
        poisoned_payment_relation: false,
      },
    ];
  });

  it('completes only the payment claimed for this tenant and invoice', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });

    await completeClaimedPayment(
      { payments: { updateMany }, $queryRaw: cleanGuardQuery } as never,
      'p1',
      't1',
      'inv1',
    );

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'p1',
        tenant_id: 't1',
        invoice_id: 'inv1',
      },
      data: { status: 'completed' },
    });
  });

  it('throws so the invoice credit and credit note roll back when the claim changed', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });

    await expect(
      completeClaimedPayment(
        { payments: { updateMany }, $queryRaw: cleanGuardQuery } as never,
        'p1',
        't1',
        'inv1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
