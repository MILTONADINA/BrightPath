import { ledgerHeadroomMocks } from './ledger-obligation.spec-helper';
import { Prisma } from '@prisma/client';
import {
  creditInvoice,
  InvoiceOverCreditException,
  setInvoiceStatusFromCurrentPaid,
} from './credit-invoice';

describe('creditInvoice — terminal-status resurrection guard', () => {
  const T = 'tenant-1';
  const INV = 'inv-1';
  let updateMany: jest.Mock;
  let findFirst: jest.Mock;
  let queryRaw: jest.Mock;
  let tx: ReturnType<typeof ledgerHeadroomMocks> & {
    $queryRaw: jest.Mock;
    invoices: { updateMany: jest.Mock; findFirst: jest.Mock };
  };

  beforeEach(() => {
    updateMany = jest.fn().mockResolvedValue({ count: 1 });
    findFirst = jest.fn().mockResolvedValue({
      amount_paid: 500,
      students: { organization_id: 'school-1' },
      total_amount: 1000,
    });
    queryRaw = jest.fn().mockImplementation((query) =>
      query.strings.join(' ').includes('locked_invoice AS MATERIALIZED')
        ? [{ invoices: 1n }]
        : [
            {
              poisoned_invoice_relation: false,
              poisoned_payment_relation: false,
            },
          ],
    );
    tx = {
      ...ledgerHeadroomMocks({}),
      $queryRaw: queryRaw,
      invoices: { updateMany, findFirst },
    };
  });

  it('POSITIVE credit filters out terminal statuses in the atomic WHERE', async () => {
    await creditInvoice(tx as never, T, INV, 250);
    // the FIRST updateMany is the atomic credit (the 2nd is the status recompute)
    expect(updateMany.mock.calls[0][0].where).toEqual({
      id: INV,
      tenant_id: T,
      deleted_at: null,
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
    // INV-MONEY-002: the underflow guard compares Decimal-to-Decimal. A plain
    // JS number here would round the bound through IEEE-754 before Prisma saw
    // it, which is precisely what the clause forbids on a @db.Decimal column.
    expect(updateMany.mock.calls[0][0].where).toEqual({
      id: INV,
      tenant_id: T,
      deleted_at: null,
      amount_paid: { gte: new Prisma.Decimal('250') },
    });
  });

  it('a zero amount carries no terminal filter and a >=0 no-op guard (R73)', async () => {
    await creditInvoice(tx as never, T, INV, 0);
    expect(updateMany.mock.calls[0][0].where).toEqual({
      id: INV,
      tenant_id: T,
      deleted_at: null,
      amount_paid: { gte: new Prisma.Decimal('0') },
    });
  });

  it('R73: a reversal that would underflow amount_paid matches 0 rows → no-op (null)', async () => {
    updateMany.mockResolvedValueOnce({ count: 0 }); // gte guard fails
    const status = await creditInvoice(tx as never, T, INV, -5000);
    expect(status).toBeNull();
    expect(updateMany.mock.calls[0][0].where.amount_paid).toEqual({
      gte: new Prisma.Decimal('5000'),
    });
  });

  it('setInvoiceStatusFromCurrentPaid is unaffected (recomputes from post-credit total)', async () => {
    const status = await setInvoiceStatusFromCurrentPaid(tx as never, T, INV);
    expect(status).toBe('partial'); // 500 of 1000
    const postWrite = updateMany.mock.calls.at(-1)![0];
    expect(postWrite.where).toEqual({
      id: INV,
      tenant_id: T,
      deleted_at: null,
    });
    expect(postWrite.data.status).toBe('partial');
    // Every direct increment/decrement caller funnels through this write, so
    // the stored balance is repaired even when the pre-existing value was NULL.
    expect(postWrite.data.balance.toString()).toBe('500');
  });

  // R77: over-credit backstop (concurrent credits push amount_paid past total).
  it('R77: a POSITIVE credit whose post-increment paid EXCEEDS total rolls the tx back', async () => {
    // Post-increment re-read shows the invoice over-credited (1200 of 1000).
    findFirst.mockResolvedValue({
      amount_paid: 1200,
      students: { organization_id: 'school-1' },
      total_amount: 1000,
    });
    await expect(
      creditInvoice(tx as never, T, INV, 600),
    ).rejects.toBeInstanceOf(InvoiceOverCreditException);
  });

  it('R77: paying EXACTLY in full (paid==total) is allowed, not treated as over-credit', async () => {
    findFirst.mockResolvedValue({
      amount_paid: 1000,
      students: { organization_id: 'school-1' },
      total_amount: 1000,
    });
    const status = await creditInvoice(tx as never, T, INV, 500);
    expect(status).toBe('paid');
  });

  it('R77: rejects even a one-cent post-increment over-credit', async () => {
    findFirst.mockResolvedValue({
      amount_paid: '1000.01',
      students: { organization_id: 'school-1' },
      total_amount: '1000.00',
    });
    await expect(creditInvoice(tx as never, T, INV, 0.01)).rejects.toThrow(
      /over-credit/i,
    );
  });

  it('rejects a positive credit against a zero obligation', async () => {
    findFirst.mockResolvedValue({
      amount_paid: '0.01',
      students: { organization_id: 'school-1' },
      total_amount: '0.00',
    });
    await expect(creditInvoice(tx as never, T, INV, '0.01')).rejects.toThrow(
      /over-credit/i,
    );
  });

  it('R77: setInvoiceStatusFromCurrentPaid does NOT enforce the cap unless asked', async () => {
    // A pre-existing paid>total (not caused by this call) must not throw by default.
    findFirst.mockResolvedValue({
      amount_paid: 1200,
      students: { organization_id: 'school-1' },
      total_amount: 1000,
    });
    await expect(
      setInvoiceStatusFromCurrentPaid(tx as never, T, INV),
    ).resolves.toBe('paid');
    await expect(
      setInvoiceStatusFromCurrentPaid(tx as never, T, INV, {
        enforceNoOverCredit: true,
      }),
    ).rejects.toThrow(/over-credit/i);
  });

  it('rejects same-tenant relation poison before claiming any credit', async () => {
    queryRaw.mockResolvedValueOnce([{ invoices: 1n }]).mockResolvedValueOnce([
      {
        poisoned_invoice_relation: true,
        poisoned_payment_relation: false,
      },
    ]);

    await expect(creditInvoice(tx as never, T, INV, 250)).rejects.toThrow(
      /relation ownership could not be established/,
    );
    expect(updateMany).not.toHaveBeenCalled();
  });
});
