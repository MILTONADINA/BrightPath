import { Prisma } from '@prisma/client';
import {
  generateInvoiceNumber,
  createInvoiceWithNumberRetry,
} from './invoice-number.helper';

function p2002(target?: string[]): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta: target ? { target } : undefined,
  });
}

describe('invoice-number.helper', () => {
  it('generates distinct high-entropy invoice numbers (> old ~32 bits)', () => {
    const a = generateInvoiceNumber();
    const b = generateInvoiceNumber();
    expect(a).not.toBe(b);
    expect(a.startsWith('INV-')).toBe(true);
    expect(a.replace(/[^A-Z0-9]/g, '').length).toBeGreaterThan(12);
  });

  it('regenerates the invoice_number and retries on a P2002 collision', async () => {
    const numbers: string[] = [];
    const create = jest
      .fn()
      .mockImplementationOnce((a: { data: { invoice_number: string } }) => {
        numbers.push(a.data.invoice_number);
        return Promise.reject(p2002(['tenant_id', 'invoice_number']));
      })
      .mockImplementationOnce((a: { data: { invoice_number: string } }) => {
        numbers.push(a.data.invoice_number);
        return Promise.resolve({ id: 'inv-1', ...a.data });
      });

    const result = (await createInvoiceWithNumberRetry(
      { create } as never,
      { tenant_id: 't1', total_amount: 100 },
      { include: { invoiceItems: true } },
    )) as { id: string };

    expect(create).toHaveBeenCalledTimes(2);
    expect(numbers[0]).not.toBe(numbers[1]); // fresh number on retry
    expect(result.id).toBe('inv-1');
  });

  it('does NOT retry a non-invoice_number unique violation (e.g. the id PK)', async () => {
    const create = jest.fn().mockRejectedValue(p2002(['id']));
    await expect(
      createInvoiceWithNumberRetry({ create } as never, { tenant_id: 't1' }),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('gives up after the bounded number of collisions', async () => {
    const create = jest
      .fn()
      .mockRejectedValue(p2002(['tenant_id', 'invoice_number']));
    await expect(
      createInvoiceWithNumberRetry(
        { create } as never,
        { tenant_id: 't1' },
        { maxAttempts: 3 },
      ),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect(create).toHaveBeenCalledTimes(3);
  });
});
