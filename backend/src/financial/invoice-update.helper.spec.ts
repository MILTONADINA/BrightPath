import { BadRequestException, NotFoundException } from '@nestjs/common';
import { buildInvoiceUpdateData } from './invoice-update.helper';

describe('buildInvoiceUpdateData', () => {
  const findFirst = jest.fn();
  const prisma = { invoices: { findFirst } } as never;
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

  it('recomputes status from the new paid total on a live invoice', async () => {
    findFirst.mockResolvedValue({ total_amount: 1000, status: 'pending' });
    const data = await buildInvoiceUpdateData(prisma, T, ID, {
      amount_paid: 1000,
    });
    expect(data.amount_paid).toBe(1000);
    expect(data.status).toBe('paid');
  });

  it('honours a caller-supplied non-terminal status over the recompute', async () => {
    findFirst.mockResolvedValue({ total_amount: 1000, status: 'pending' });
    const data = await buildInvoiceUpdateData(prisma, T, ID, {
      amount_paid: 500,
      status: 'partial',
    });
    expect(data.status).toBe('partial');
  });

  it('passes a scalar-only patch through with updated_at (no amount_paid)', async () => {
    findFirst.mockResolvedValue({ total_amount: 1000, status: 'pending' });
    const data = await buildInvoiceUpdateData(prisma, T, ID, { notes: 'n' });
    expect(data.notes).toBe('n');
    expect(data.updated_at).toBeInstanceOf(Date);
    expect(data.amount_paid).toBeUndefined();
  });
});
