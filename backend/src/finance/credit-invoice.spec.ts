import {
  creditInvoice,
  setInvoiceStatusFromCurrentPaid,
} from './credit-invoice';

describe('creditInvoice — terminal-status resurrection guard', () => {
  const T = 'tenant-1';
  const INV = 'inv-1';
  let updateMany: jest.Mock;
  let findFirst: jest.Mock;
  let tx: { invoices: { updateMany: jest.Mock; findFirst: jest.Mock } };

  beforeEach(() => {
    updateMany = jest.fn().mockResolvedValue({ count: 1 });
    findFirst = jest
      .fn()
      .mockResolvedValue({ amount_paid: 500, total_amount: 1000 });
    tx = { invoices: { updateMany, findFirst } };
  });

  it('POSITIVE credit filters out terminal statuses in the atomic WHERE', async () => {
    await creditInvoice(tx as never, T, INV, 250);
    // the FIRST updateMany is the atomic credit (the 2nd is the status recompute)
    expect(updateMany.mock.calls[0][0].where).toEqual({
      id: INV,
      tenant_id: T,
      status: { notIn: ['cancelled', 'void', 'refunded'] },
    });
  });

  it('returns null (no resurrection) when the terminal filter claims 0 rows', async () => {
    updateMany.mockResolvedValueOnce({ count: 0 }); // cancelled invoice → no match
    const res = await creditInvoice(tx as never, T, INV, 250);
    expect(res).toBeNull();
    // status recompute never runs → the written-off invoice is not touched
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('NEGATIVE amount (reversal) allowed on ANY status but guarded against amount_paid underflow (R73)', async () => {
    await creditInvoice(tx as never, T, INV, -250);
    // No terminal-status filter (a reversal may apply to any status), but the
    // decrement is guarded so amount_paid can never go below zero.
    expect(updateMany.mock.calls[0][0].where).toEqual({
      id: INV,
      tenant_id: T,
      amount_paid: { gte: 250 },
    });
  });

  it('a zero amount carries no terminal filter and a >=0 no-op guard (R73)', async () => {
    await creditInvoice(tx as never, T, INV, 0);
    expect(updateMany.mock.calls[0][0].where).toEqual({
      id: INV,
      tenant_id: T,
      amount_paid: { gte: 0 },
    });
  });

  it('R73: a reversal that would underflow amount_paid matches 0 rows → no-op (null)', async () => {
    updateMany.mockResolvedValueOnce({ count: 0 }); // gte guard fails
    const status = await creditInvoice(tx as never, T, INV, -5000);
    expect(status).toBeNull();
    expect(updateMany.mock.calls[0][0].where.amount_paid).toEqual({ gte: 5000 });
  });

  it('setInvoiceStatusFromCurrentPaid is unaffected (recomputes from post-credit total)', async () => {
    const status = await setInvoiceStatusFromCurrentPaid(tx as never, T, INV);
    expect(status).toBe('partial'); // 500 of 1000
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: INV, tenant_id: T },
      data: { status: 'partial' },
    });
  });
});
