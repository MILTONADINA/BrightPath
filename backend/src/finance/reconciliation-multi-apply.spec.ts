import { applyPaymentAcrossInvoices } from './reconciliation-multi-apply';

/**
 * R4-09 regression: a lump-sum payment that covers several invoices must credit
 * EVERY matched invoice, not only the first. The prior single-scalar-claim path
 * short-circuited after invoice #1 (payments.invoice_id no longer null) yet
 * reported all invoices as matched.
 */
describe('applyPaymentAcrossInvoices', () => {
  const makeTx = (claimCount = 1) => ({
    payments: {
      updateMany: jest.fn().mockResolvedValue({ count: claimCount }),
    },
    invoices: {
      findFirst: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve(
          // i-missing models an invoice not present under this tenant.
          where.id === 'i-missing'
            ? null
            : { amount_paid: 0, total_amount: 100 },
        ),
      ),
      update: jest.fn().mockResolvedValue({}),
    },
  });

  it('returns [] for an empty application list (no claim attempted)', async () => {
    const tx = makeTx();
    const credited = await applyPaymentAcrossInvoices(
      tx as any,
      'p1',
      't1',
      [],
    );
    expect(credited).toEqual([]);
    expect(tx.payments.updateMany).not.toHaveBeenCalled();
  });

  it('claims the payment ONCE then credits EVERY invoice (R4-09)', async () => {
    const tx = makeTx();
    const credited = await applyPaymentAcrossInvoices(tx as any, 'p1', 't1', [
      { invoiceId: 'i1', amount: 60 },
      { invoiceId: 'i2', amount: 40 },
    ]);

    // single batch claim, marked with the first invoice id
    expect(tx.payments.updateMany).toHaveBeenCalledTimes(1);
    expect(tx.payments.updateMany).toHaveBeenCalledWith({
      where: { id: 'p1', tenant_id: 't1', invoice_id: null },
      data: { invoice_id: 'i1' },
    });
    // both invoices credited via creditInvoice (amount_paid increment + status)
    expect(tx.invoices.update).toHaveBeenCalledTimes(2);
    expect(tx.invoices.update).toHaveBeenCalledWith({
      where: { id: 'i1' },
      data: { amount_paid: { increment: 60 }, status: 'partial' },
    });
    expect(tx.invoices.update).toHaveBeenCalledWith({
      where: { id: 'i2' },
      data: { amount_paid: { increment: 40 }, status: 'partial' },
    });
    expect(credited).toEqual(['i1', 'i2']);
  });

  it('credits nothing and returns [] when the payment is already claimed (count 0)', async () => {
    const tx = makeTx(0);
    const credited = await applyPaymentAcrossInvoices(tx as any, 'p1', 't1', [
      { invoiceId: 'i1', amount: 60 },
      { invoiceId: 'i2', amount: 40 },
    ]);
    expect(credited).toEqual([]);
    expect(tx.invoices.update).not.toHaveBeenCalled();
  });

  it('only reports invoices that were actually credited (skips missing invoices)', async () => {
    const tx = makeTx();
    const credited = await applyPaymentAcrossInvoices(tx as any, 'p1', 't1', [
      { invoiceId: 'i1', amount: 60 },
      { invoiceId: 'i-missing', amount: 40 },
    ]);
    // i-missing resolves to null under this tenant → never reported as matched
    expect(credited).toEqual(['i1']);
    expect(tx.invoices.update).toHaveBeenCalledTimes(1);
  });
});
