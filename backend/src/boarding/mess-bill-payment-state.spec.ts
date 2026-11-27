import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  deriveMessBillPaymentStatus,
  updateMessBillWithDerivedState,
} from './mess-bill-payment-state';

describe('deriveMessBillPaymentStatus', () => {
  it('keeps a one-cent remainder beyond IEEE safe precision partial', () => {
    expect(
      deriveMessBillPaymentStatus('9007199254740992.01', '9007199254740992.00'),
    ).toBe('partial');
  });

  it('recognises exact decimal equality as paid', () => {
    expect(deriveMessBillPaymentStatus('0.30', '0.30')).toBe('paid');
  });
});

describe('updateMessBillWithDerivedState', () => {
  const existing = { total_amount: '10.00', amount_paid: '0.00' };
  const scope = { tenantWide: true, organizationIds: [] as string[] };

  it('answers not found when the scoped update matches no row', async () => {
    const prisma = {
      mess_bills: {
        updateMany: jest.fn(async () => ({ count: 0 })),
        findFirst: jest.fn(),
      },
    };
    const error = await updateMessBillWithDerivedState(
      prisma as never,
      'bill-1',
      'tenant-1',
      { amount_paid: '1.00' },
      existing,
      scope,
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotFoundException);
    expect(prisma.mess_bills.findFirst).not.toHaveBeenCalled();
  });

  it('turns the amount check constraint into a conflict and rethrows other errors', async () => {
    const constraint = new Prisma.PrismaClientKnownRequestError('check', {
      code: 'P2004',
      clientVersion: 'test',
      meta: { code: '23514' },
    });
    const prisma = {
      mess_bills: {
        updateMany: jest.fn(async () => {
          throw constraint;
        }),
      },
    };
    const error = await updateMessBillWithDerivedState(
      prisma as never,
      'bill-1',
      'tenant-1',
      {},
      existing,
      scope,
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictException);

    const other = new Error('db down');
    prisma.mess_bills.updateMany.mockRejectedValueOnce(other);
    await expect(
      updateMessBillWithDerivedState(
        prisma as never,
        'bill-1',
        'tenant-1',
        {},
        existing,
        scope,
      ),
    ).rejects.toBe(other);
  });
});
