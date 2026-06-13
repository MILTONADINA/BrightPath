import { NotFoundException } from '@nestjs/common';
import { applyPaymentUpdate } from './payment-recredit';

const T = 'tenant-1';

/**
 * Direct unit coverage for the OLD/NEW resolution branches in applyPaymentUpdate
 * (R6-20): optional-field defaults (invoice_id / amount / status === undefined),
 * the `Number(...) || 0` falls, the re-pointed-invoice tenant validation, and
 * the reverse / re-apply ledger calls.
 */
const makeTx = (overrides: {
  existing: unknown;
  target?: unknown;
}): {
  payments: { findFirst: jest.Mock; update: jest.Mock };
  invoices: { findFirst: jest.Mock; update: jest.Mock };
} => ({
  payments: {
    findFirst: jest.fn().mockResolvedValue(overrides.existing),
    update: jest.fn().mockResolvedValue({ id: 'p-1', updated: true }),
  },
  invoices: {
    findFirst: jest.fn().mockResolvedValue(overrides.target ?? null),
    // creditInvoice reads then updates the invoice; return a found invoice so
    // the {increment} update fires and status is recomputed.
    update: jest.fn().mockResolvedValue({}),
  },
});

describe('applyPaymentUpdate (R6-20)', () => {
  afterEach(() => jest.clearAllMocks());

  it('404s when the payment does not exist under the tenant', async () => {
    const tx = makeTx({ existing: null });
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-x', { status: 'failed' }),
    ).rejects.toThrow(NotFoundException);
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('defaults every field to the OLD state when the patch omits them', async () => {
    // existing is completed+credits inv-1; patch only touches notes, so
    // invoice_id/amount/status all take the `=== undefined` (old) branch.
    const tx = makeTx({
      existing: {
        amount: 5000,
        status: 'completed',
        invoice_id: 'inv-1',
      },
    });
    // creditInvoice needs to find the invoice for both the reverse and re-apply.
    tx.invoices.findFirst.mockResolvedValue({
      amount_paid: 5000,
      total_amount: 5000,
    });
    const updated = await applyPaymentUpdate(tx as never, T, 'p-1', {
      notes: 'corrected note',
    });
    expect(updated).toEqual({ id: 'p-1', updated: true });
    // old contribution reversed (-5000) then new re-applied (+5000) => two
    // creditInvoice runs => two invoice updates, both on inv-1.
    expect(tx.invoices.update).toHaveBeenCalledTimes(2);
    expect(tx.invoices.update.mock.calls[0][0]).toMatchObject({
      where: { id: 'inv-1' },
      data: { amount_paid: { increment: -5000 } },
    });
    expect(tx.invoices.update.mock.calls[1][0]).toMatchObject({
      where: { id: 'inv-1' },
      data: { amount_paid: { increment: 5000 } },
    });
  });

  it('treats a null/zero old amount and a non-crediting old status as no reversal', async () => {
    // existing.amount null => Number(null)||0 === 0; status 'pending' =>
    // oldCredits false, so the reverse block is skipped.
    const tx = makeTx({
      existing: { amount: null, status: 'pending', invoice_id: 'inv-1' },
    });
    await applyPaymentUpdate(tx as never, T, 'p-1', { amount: 200 });
    // status still 'pending' (omitted) => newCredits false => no re-apply.
    expect(tx.invoices.update).not.toHaveBeenCalled();
  });

  it('takes the explicit-value branch for invoice_id / amount / status', async () => {
    // old: not crediting (failed) on inv-old; new: completed, amount 1000,
    // re-pointed to inv-new => exercises the `!== undefined` value branches and
    // the re-point validation + re-apply.
    const tx = makeTx({
      existing: { amount: 999, status: 'failed', invoice_id: 'inv-old' },
      target: { id: 'inv-new' },
    });
    tx.invoices.findFirst.mockImplementation(({ where }: never) => {
      const w = where as { id: string };
      if (w.id === 'inv-new')
        return Promise.resolve({ amount_paid: 0, total_amount: 1000 });
      return Promise.resolve(null);
    });
    await applyPaymentUpdate(tx as never, T, 'p-1', {
      invoice_id: 'inv-new',
      amount: 1000,
      status: 'completed',
    });
    // re-applied on inv-new (+1000); old did not credit so no reversal.
    expect(tx.invoices.update).toHaveBeenCalledTimes(1);
    expect(tx.invoices.update.mock.calls[0][0]).toMatchObject({
      where: { id: 'inv-new' },
      data: { amount_paid: { increment: 1000 } },
    });
  });

  it('coerces a null new invoice_id and a non-numeric new amount to defaults', async () => {
    // data.invoice_id explicitly null => `?? null`; data.amount NaN-ish => `|| 0`.
    const tx = makeTx({
      existing: { amount: 300, status: 'completed', invoice_id: 'inv-1' },
    });
    tx.invoices.findFirst.mockResolvedValue({
      amount_paid: 300,
      total_amount: 300,
    });
    await applyPaymentUpdate(tx as never, T, 'p-1', {
      invoice_id: null,
      amount: 'not-a-number' as unknown as number,
      status: 'paid',
    });
    // old credited inv-1 (-300 reverse). new invoice_id null => no re-apply.
    expect(tx.invoices.update).toHaveBeenCalledTimes(1);
    expect(tx.invoices.update.mock.calls[0][0]).toMatchObject({
      where: { id: 'inv-1' },
      data: { amount_paid: { increment: -300 } },
    });
  });

  it('404s when a re-pointed crediting invoice is not in the caller tenant', async () => {
    const tx = makeTx({
      existing: { amount: 100, status: 'pending', invoice_id: 'inv-old' },
      target: null, // foreign / missing target invoice
    });
    await expect(
      applyPaymentUpdate(tx as never, T, 'p-1', {
        invoice_id: 'inv-foreign',
        status: 'completed',
      }),
    ).rejects.toThrow(NotFoundException);
    // validation 404 happens before the patch write.
    expect(tx.payments.update).not.toHaveBeenCalled();
  });

  it('skips the re-point validation when the invoice does not change', async () => {
    // newInvoiceId === oldInvoiceId => the `!== oldInvoiceId` guard short-
    // circuits, so the target lookup is never performed even though we credit.
    const tx = makeTx({
      existing: { amount: 400, status: 'completed', invoice_id: 'inv-1' },
    });
    tx.invoices.findFirst.mockResolvedValue({
      amount_paid: 400,
      total_amount: 400,
    });
    await applyPaymentUpdate(tx as never, T, 'p-1', { status: 'completed' });
    // findFirst is only the creditInvoice reads (reverse + re-apply), never the
    // target-tenant validation (same invoice).
    expect(tx.invoices.findFirst).toHaveBeenCalledTimes(2);
  });
});
