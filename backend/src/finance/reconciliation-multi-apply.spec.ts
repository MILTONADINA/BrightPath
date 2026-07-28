import { applyPaymentAcrossInvoices } from './reconciliation-multi-apply';

/**
 * R4-09 regression: a lump-sum payment that covers several invoices must credit
 * EVERY matched invoice, not only the first. The prior single-scalar-claim path
 * short-circuited after invoice #1 (payments.invoice_id no longer null) yet
 * reported all invoices as matched.
 */
describe('applyPaymentAcrossInvoices', () => {
  // Models the post-increment status flow (R10-09 sibling). creditInvoice does an
  // atomic `invoices.updateMany {increment}` first — a missing invoice claims 0
  // rows and is skipped — then setInvoiceStatusFromCurrentPaid re-reads via
  // `invoices.findFirst` and derives the status from the POST-increment total. We
  // track a per-id running paid total so the re-read reflects the increment.
  const makeTx = (
    claimCount = 1,
    startPaid: Record<string, number> = {},
    totals: Record<string, number> = {},
  ) => {
    const paid: Record<string, number> = { ...startPaid };
    return {
      payments: {
        updateMany: jest.fn().mockResolvedValue({ count: claimCount }),
        // metadata.invoice_allocations recording (read-existing + update).
        findFirst: jest.fn().mockResolvedValue({ metadata: null }),
        update: jest.fn().mockResolvedValue({}),
      },
      invoices: {
        updateMany: jest.fn(
          ({
            where,
            data,
          }: {
            where: { id: string };
            data: { amount_paid?: { increment: number } };
          }) => {
            // i-missing models an invoice not present under this tenant: the
            // increment claims 0 rows, so it is never credited or re-read.
            if (where.id === 'i-missing') return Promise.resolve({ count: 0 });
            if (data.amount_paid?.increment !== undefined) {
              paid[where.id] =
                (paid[where.id] ?? 0) + data.amount_paid.increment;
            }
            return Promise.resolve({ count: 1 });
          },
        ),
        findFirst: jest.fn(({ where }: { where: { id: string } }) =>
          // i-missing is absent under this tenant: the pre-credit balance re-read
          // (R13-02 cap) returns null, so it is skipped before any credit.
          Promise.resolve(
            where.id === 'i-missing'
              ? null
              : {
                  amount_paid: paid[where.id] ?? 0,
                  total_amount: totals[where.id] ?? 100,
                },
          ),
        ),
      },
    };
  };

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
    // both invoices credited via creditInvoice: each does an atomic increment
    // then a status derived from the POST-increment total (i1: 0+60=60/100 →
    // partial; i2: 0+40=40/100 → partial). 2 invoices × (increment + status) = 4.
    expect(tx.invoices.updateMany).toHaveBeenCalledTimes(4);
    expect(tx.invoices.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'i1',
        tenant_id: 't1',
        status: { notIn: ['cancelled', 'void', 'refunded'] },
      },
      data: { amount_paid: { increment: 60 } },
    });
    expect(tx.invoices.updateMany).toHaveBeenCalledWith({
      where: { id: 'i1', tenant_id: 't1' },
      data: expect.objectContaining({ status: 'partial' }),
    });
    expect(tx.invoices.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'i2',
        tenant_id: 't1',
        status: { notIn: ['cancelled', 'void', 'refunded'] },
      },
      data: { amount_paid: { increment: 40 } },
    });
    expect(tx.invoices.updateMany).toHaveBeenCalledWith({
      where: { id: 'i2', tenant_id: 't1' },
      data: expect.objectContaining({ status: 'partial' }),
    });
    expect(credited).toEqual(['i1', 'i2']);
  });

  it('R13-02: caps each credit to the invoice remaining balance (defense in depth)', async () => {
    // Even if the caller passes an amount LARGER than the open balance (e.g. a
    // stale allocation), the apply path must clamp it to total - amount_paid so
    // amount_paid can never exceed total. i1: total 1000, already paid 800 →
    // balance 200; an application of 1000 must be credited as only 200.
    const tx = makeTx(1, { i1: 800 }, { i1: 1000 });
    const credited = await applyPaymentAcrossInvoices(tx as any, 'p1', 't1', [
      { invoiceId: 'i1', amount: 1000 },
    ]);
    expect(credited).toEqual(['i1']);
    // Clamped to the 200 balance — NOT the requested 1000.
    expect(tx.invoices.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'i1',
        tenant_id: 't1',
        status: { notIn: ['cancelled', 'void', 'refunded'] },
      },
      data: { amount_paid: { increment: 200 } },
    });
    expect(tx.invoices.updateMany).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: { amount_paid: { increment: 1000 } },
      }),
    );
    // 800 + 200 = 1000 of 1000 → paid.
    expect(tx.invoices.updateMany).toHaveBeenCalledWith({
      where: { id: 'i1', tenant_id: 't1' },
      data: expect.objectContaining({ status: 'paid' }),
    });
  });

  it('R13-02: skips an invoice with no remaining balance (already fully paid)', async () => {
    // i1 already fully paid (balance 0): the cap is 0, so it is skipped entirely
    // — never credited or reported.
    const tx = makeTx(1, { i1: 1000 }, { i1: 1000 });
    const credited = await applyPaymentAcrossInvoices(tx as any, 'p1', 't1', [
      { invoiceId: 'i1', amount: 500 },
    ]);
    expect(credited).toEqual([]);
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('credits nothing and returns [] when the payment is already claimed (count 0)', async () => {
    const tx = makeTx(0);
    const credited = await applyPaymentAcrossInvoices(tx as any, 'p1', 't1', [
      { invoiceId: 'i1', amount: 60 },
      { invoiceId: 'i2', amount: 40 },
    ]);
    expect(credited).toEqual([]);
    expect(tx.invoices.updateMany).not.toHaveBeenCalled();
  });

  it('only reports invoices that were actually credited (skips missing invoices)', async () => {
    const tx = makeTx();
    const credited = await applyPaymentAcrossInvoices(tx as any, 'p1', 't1', [
      { invoiceId: 'i1', amount: 60 },
      { invoiceId: 'i-missing', amount: 40 },
    ]);
    // i-missing returns null on the pre-credit balance re-read → skipped before
    // any credit (never credited or reported).
    expect(credited).toEqual(['i1']);
    // i1: increment + status = 2 calls; i-missing: no writes at all.
    expect(tx.invoices.updateMany).toHaveBeenCalledTimes(2);
  });
});
