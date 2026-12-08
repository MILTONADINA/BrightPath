import { BadRequestException, NotFoundException } from '@nestjs/common';
import { buildInvoiceUpdateData } from './invoice-update.helper';

describe('buildInvoiceUpdateData', () => {
  const findFirst = jest.fn();
  const prisma = {
    $queryRaw: jest.fn().mockImplementation((query) =>
      query.strings.join(' ').includes('locked_invoice AS MATERIALIZED')
        ? [{ invoices: 1n }]
        : [
            {
              poisoned_invoice_relation: false,
              poisoned_payment_relation: false,
            },
          ],
    ),
    $transaction: jest.fn((callback) => callback(prisma)),
    invoices: { findFirst },
  } as never;
  const T = 'tenant-1';
  const ID = 'inv-1';

  afterEach(() => jest.clearAllMocks());

  it('throws NotFound when the invoice is not in the tenant', async () => {
    findFirst.mockResolvedValue(null);
    await expect(
      buildInvoiceUpdateData(prisma, T, ID, { notes: 'x' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it.each(['cancelled', 'void', 'refunded', 'CANCELLED'])(
    'refuses to build an update for a %s (written-off) invoice — no resurrection',
    async (status) => {
      findFirst.mockResolvedValue({ total_amount: 1000, status });
      await expect(
        buildInvoiceUpdateData(prisma, T, ID, { amount_paid: 1000 }),
      ).rejects.toBeInstanceOf(BadRequestException);
      // even a status-only PATCH is rejected on a terminal source
      await expect(
        buildInvoiceUpdateData(prisma, T, ID, { status: 'paid' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it('W2-06a: refuses a fabricated paid total on a live invoice', async () => {
    findFirst.mockResolvedValue({ total_amount: 1000, status: 'pending' });
    await expect(
      buildInvoiceUpdateData(prisma, T, ID, { amount_paid: 1000 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(findFirst.mock.results[0].value).resolves.toMatchObject({
      total_amount: 1000,
      status: 'pending',
    });
    expect(prisma).not.toHaveProperty('invoices.updateMany');
  });

  it('rejects a caller-authored payment-derived status even when it matches the recompute', async () => {
    findFirst.mockResolvedValue({ total_amount: 1000, status: 'pending' });
    await expect(
      buildInvoiceUpdateData(prisma, T, ID, {
        amount_paid: 500,
        status: 'partial',
      }),
    ).rejects.toThrow('must be derived from payments');
  });

  it('passes a scalar-only patch through with updated_at (no amount_paid)', async () => {
    findFirst.mockResolvedValue({ total_amount: 1000, status: 'pending' });
    const data = await buildInvoiceUpdateData(prisma, T, ID, { notes: 'n' });
    expect(data.notes).toBe('n');
    expect(data.updated_at).toBeInstanceOf(Date);
    expect(data.amount_paid).toBeUndefined();
  });

  it('W2-06a: preserves notes, due date and operator-managed status without money changes', async () => {
    findFirst.mockResolvedValue({
      total_amount: 1000,
      amount_paid: 0,
      status: 'pending',
    });
    const data = await buildInvoiceUpdateData(prisma, T, ID, {
      notes: 'Reminder agreed',
      due_date: '2026-12-15',
      status: 'overdue',
    });
    expect(data).toEqual({
      notes: 'Reminder agreed',
      due_date: new Date('2026-12-15'),
      status: 'overdue',
      updated_at: expect.any(Date),
    });
    expect(data).not.toHaveProperty('amount_paid');
    expect(data).not.toHaveProperty('balance');
  });

  it.each(['draft', 'pending', 'partial', 'overdue'])(
    'refuses to downgrade a fully-paid invoice to %s via generic PATCH (revenue-hiding / re-dunning)',
    async (status) => {
      findFirst.mockResolvedValue({
        total_amount: 1000,
        status: 'paid',
        amount_paid: 1000,
      });
      await expect(
        buildInvoiceUpdateData(prisma, T, ID, { status }),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

  it('refuses to erase a paid invoice by writing {status:draft, amount_paid:0}', async () => {
    findFirst.mockResolvedValue({
      total_amount: 1000,
      status: 'paid',
      amount_paid: 1000,
    });
    await expect(
      buildInvoiceUpdateData(prisma, T, ID, {
        status: 'draft',
        amount_paid: 0,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses to revert a partially-paid invoice to draft (hides the collected amount)', async () => {
    findFirst.mockResolvedValue({
      total_amount: 1000,
      status: 'partial',
      amount_paid: 500,
    });
    await expect(
      buildInvoiceUpdateData(prisma, T, ID, { status: 'draft' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('W2-06a: refuses a partial → paid collection through generic PATCH', async () => {
    findFirst.mockResolvedValue({
      total_amount: 1000,
      status: 'partial',
      amount_paid: 500,
    });
    await expect(
      buildInvoiceUpdateData(prisma, T, ID, { amount_paid: 1000 }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('W2-06a: refuses over-collection rather than clamping a fabricated total', async () => {
    findFirst.mockResolvedValue({ total_amount: 100, status: 'pending' });
    await expect(
      buildInvoiceUpdateData(prisma, T, ID, { amount_paid: 5000 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(findFirst.mock.results[0].value).resolves.toMatchObject({
      total_amount: 100,
      status: 'pending',
    });
    expect(prisma).not.toHaveProperty('invoices.updateMany');
  });

  it('rejects a positive amount_paid when the invoice total is 0', async () => {
    findFirst.mockResolvedValue({ total_amount: 0, status: 'pending' });
    await expect(
      buildInvoiceUpdateData(prisma, T, ID, { amount_paid: 250 }),
    ).rejects.toThrow('amount_paid must be recorded through payments');
  });

  it('W2-06a: refuses even a zero-paid PATCH on a zero-total invoice', async () => {
    findFirst.mockResolvedValue({ total_amount: 0, status: 'pending' });
    await expect(
      buildInvoiceUpdateData(prisma, T, ID, { amount_paid: 0 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma).not.toHaveProperty('invoices.updateMany');
  });
});
