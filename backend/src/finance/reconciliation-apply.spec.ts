import { BadRequestException, NotFoundException } from '@nestjs/common';
import { applyPaymentToInvoiceRun } from './reconciliation-apply.helper';

// R44: the MANUAL reconcile path (client-supplied paymentId + invoiceId) must
// enforce the same-student and same-currency invariants the create/recredit
// paths and the auto-match engine already enforce.
describe('applyPaymentToInvoiceRun — cross-entity guards (R44)', () => {
  function makeTx(payment: unknown, invoice: unknown) {
    return {
      payments: {
        findFirst: jest.fn().mockResolvedValue(payment),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      invoices: {
        findFirst: jest.fn().mockResolvedValue(invoice),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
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

  it('applies when student and currency match (null currency treated as USD)', async () => {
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
    const ok = await applyPaymentToInvoiceRun(tx, base);
    expect(ok).toBe(true);
  });
});
