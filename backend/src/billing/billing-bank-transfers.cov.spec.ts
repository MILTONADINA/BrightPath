import {
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { BillingBankTransfersService } from './billing-bank-transfers.service';
import { completeReceipt } from '../finance/receipt-completion.helper';

jest.mock('../finance/receipt-completion.helper', () => ({
  completeReceipt: jest.fn(),
}));

const complete = completeReceipt as jest.Mock;

function build() {
  const payments = {
    findFirst: jest.fn().mockResolvedValue({
      id: 'p1',
      invoice_id: 'i1',
      amount: '10',
      currency: 'KES',
      payment_reference: 'R',
      status: 'pending',
    }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const prisma: any = {
    profiles: { findUnique: jest.fn() },
    payments,
    payment_events: { create: jest.fn() },
  };
  prisma.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prisma));
  return { prisma, payments, service: new BillingBankTransfersService(prisma) };
}

describe('BillingBankTransfersService review conflicts', () => {
  beforeEach(() => jest.clearAllMocks());

  it('rejects an empty trusted tenant id without a profile lookup', async () => {
    const { service, prisma } = build();
    await expect(
      service.review('u', 'p1', 'reject', {} as never, ''),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('conflicts when receipt completion reports no change', async () => {
    const { service, prisma } = build();
    complete.mockResolvedValue({ changed: false });
    await expect(
      service.review('u', 'p1', 'verify', { notes: 'n' } as never, 't1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(complete).toHaveBeenCalledWith(
      prisma,
      't1',
      'p1',
      { notes: 'n' },
      undefined,
    );
    expect(prisma.payment_events.create).not.toHaveBeenCalled();
  });

  it('conflicts when the reject claim updates no row', async () => {
    const { service, payments, prisma } = build();
    payments.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.review('u', 'p1', 'reject', {} as never, 't1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 't1', status: 'pending' }),
      }),
    );
    expect(prisma.payment_events.create).not.toHaveBeenCalled();
  });

  it('conflicts when the committed payment lost its currency', async () => {
    const { service, payments, prisma } = build();
    payments.findFirst
      .mockResolvedValueOnce({
        id: 'p1',
        invoice_id: 'i1',
        amount: '10',
        currency: 'KES',
        payment_reference: 'R',
        status: 'pending',
      })
      .mockResolvedValueOnce(null);
    await expect(
      service.review('u', 'p1', 'reject', {} as never, 't1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.payment_events.create).not.toHaveBeenCalled();
  });
});
