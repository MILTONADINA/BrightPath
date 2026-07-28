import { Prisma } from '@prisma/client';
import {
  generateReceiptNumber,
  createPaymentWithReceiptRetry,
} from './financial-receipt-number.helper';

function p2002(
  target: string[] | undefined,
): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta: target ? { target } : undefined,
  });
}

describe('financial-receipt-number.helper', () => {
  it('generates distinct high-entropy receipt numbers', () => {
    const a = generateReceiptNumber('RCP');
    const b = generateReceiptNumber('RCP');
    expect(a).not.toBe(b);
    expect(a.startsWith('RCP-')).toBe(true);
    // Far more than the old ~32-bit single UUID group.
    expect(a.replace(/[^A-Z0-9]/g, '').length).toBeGreaterThan(12);
  });

  it('regenerates the receipt_number and retries once on a P2002 collision', async () => {
    const receipts: string[] = [];
    const create = jest
      .fn()
      .mockImplementationOnce((args: { data: { receipt_number: string } }) => {
        receipts.push(args.data.receipt_number);
        return Promise.reject(p2002(['tenant_id', 'receipt_number']));
      })
      .mockImplementationOnce((args: { data: { receipt_number: string } }) => {
        receipts.push(args.data.receipt_number);
        return Promise.resolve({ id: 'pay-1', ...args.data });
      });

    const result = await createPaymentWithReceiptRetry(
      { create } as never,
      'RCP',
      { tenant_id: 't1', amount: 100 },
    );

    expect(create).toHaveBeenCalledTimes(2);
    expect(receipts).toHaveLength(2);
    // The retry must use a FRESH receipt number, not the colliding one.
    expect(receipts[0]).not.toBe(receipts[1]);
    expect((result as { id: string }).id).toBe('pay-1');
  });

  it('does NOT retry a non-receipt unique-constraint violation', async () => {
    const create = jest
      .fn()
      .mockRejectedValue(p2002(['tenant_id', 'payment_reference']));

    await expect(
      createPaymentWithReceiptRetry({ create } as never, 'RCP', {
        tenant_id: 't1',
      }),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('gives up after the bounded number of collisions', async () => {
    const create = jest
      .fn()
      .mockRejectedValue(p2002(['tenant_id', 'receipt_number']));

    await expect(
      createPaymentWithReceiptRetry(
        { create } as never,
        'RCP',
        { tenant_id: 't1' },
        { maxAttempts: 3 },
      ),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect(create).toHaveBeenCalledTimes(3);
  });
});
