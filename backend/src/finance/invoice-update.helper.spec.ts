import { BadRequestException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { updateInvoice } from './invoice-update.helper';

describe('updateInvoice — generic-PATCH illegal-transition guard', () => {
  const profilesFindUnique = jest.fn();
  const invFindFirst = jest.fn();
  const invUpdateMany = jest.fn();
  const prisma = {
    $queryRaw: jest.fn().mockImplementation((query) => {
      const sql = query.strings.join(' ');
      if (sql.includes('AS net_allocated')) return [];
      return sql.includes('locked_invoice AS MATERIALIZED')
        ? [{ invoices: 1n }]
        : [
            {
              poisoned_invoice_relation: false,
              poisoned_payment_relation: false,
            },
          ];
    }),
    $transaction: jest.fn((callback) => callback(prisma)),
    profiles: { findUnique: profilesFindUnique },
    invoices: { findFirst: invFindFirst, updateMany: invUpdateMany },
    payment_plans: { findFirst: jest.fn() },
  } as never;
  const U = 'user-1';
  const ID = 'inv-1';

  beforeEach(() => {
    jest.clearAllMocks();
    profilesFindUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
  });

  it.each(['draft', 'pending', 'overdue'])(
    'refuses to downgrade a fully-paid invoice to %s (no updateMany fires)',
    async (status) => {
      invFindFirst.mockResolvedValueOnce({ status: 'paid', amount_paid: 1000 });
      await expect(
        updateInvoice(prisma, U, ID, { status }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(invUpdateMany).not.toHaveBeenCalled();
    },
  );

  it('refuses to revert a partially-paid invoice to draft', async () => {
    invFindFirst.mockResolvedValueOnce({ status: 'partial', amount_paid: 500 });
    await expect(
      updateInvoice(prisma, U, ID, { status: 'draft' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(invUpdateMany).not.toHaveBeenCalled();
  });

  it('throws when the invoice is not in the caller tenant', async () => {
    invFindFirst.mockResolvedValueOnce(null);
    await expect(
      updateInvoice(prisma, U, ID, { status: 'pending' }),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('allows a legit forward status edit (pending → overdue)', async () => {
    invFindFirst
      .mockResolvedValueOnce({ status: 'pending', amount_paid: 0 }) // pre-read
      .mockResolvedValueOnce({ id: ID, status: 'overdue', invoiceItems: [] }); // final read
    invUpdateMany.mockResolvedValue({ count: 1 });
    const res = await updateInvoice(prisma, U, ID, { status: 'overdue' });
    expect(invUpdateMany).toHaveBeenCalledTimes(1);
    expect(res).toMatchObject({ status: 'overdue' });
  });

  it('refuses to move an invoice with an active payment plan back to draft', async () => {
    invFindFirst.mockResolvedValueOnce({ status: 'pending', amount_paid: 0 });
    prisma.payment_plans.findFirst.mockResolvedValueOnce({ id: 'plan-1' });

    await expect(
      updateInvoice(prisma, U, ID, { status: 'draft' }),
    ).rejects.toThrow('active payment plan');
    expect(invUpdateMany).not.toHaveBeenCalled();
    expect(prisma.payment_plans.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          invoice_id: ID,
          status: 'active',
          deleted_at: null,
        }),
      }),
    );
  });
});
