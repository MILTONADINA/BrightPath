import { Prisma } from '@prisma/client';
import {
  bulkInvoiceRequestId,
  isBulkInvoiceReplay,
  resolveBulkInvoiceRequestId,
} from './bulk-invoice-idempotency.helper';

describe('bulk invoice idempotency', () => {
  const obligation = {
    tenantId: 'tenant-1',
    studentId: 'student-1',
    academicYearId: 'year-1',
    termId: 'term-1',
    dueDate: '2026-07-31',
    feeStructureIds: ['fee-b', 'fee-a'],
  };

  function replayPrisma(findFirst: jest.Mock, poisoned = false) {
    const tx = {
      invoices: { findFirst },
      $queryRaw: jest.fn().mockImplementation((query) =>
        query.strings.join(' ').includes('locked_invoice AS MATERIALIZED')
          ? [{ invoices: 1n }]
          : [
              {
                poisoned_invoice_relation: poisoned,
                poisoned_payment_relation: false,
              },
            ],
      ),
    };
    return {
      $transaction: jest.fn((work) => work(tx)),
    };
  }

  it('derives the same UUID for the same obligation regardless of fee order', () => {
    const first = bulkInvoiceRequestId(obligation);
    const replay = bulkInvoiceRequestId({
      ...obligation,
      feeStructureIds: ['fee-a', 'fee-b'],
    });

    expect(first).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(replay).toBe(first);
    expect(
      bulkInvoiceRequestId({ ...obligation, studentId: 'student-2' }),
    ).not.toBe(first);
    expect(
      bulkInvoiceRequestId({
        ...obligation,
        feeAmountsById: { 'fee-a': 9000, 'fee-b': 2000 },
      }),
    ).toBe(
      bulkInvoiceRequestId({
        ...obligation,
        feeAmountsById: { 'fee-a': 8000, 'fee-b': 2000 },
      }),
    );
  });

  it('resolves without consulting mutable invoice state', async () => {
    const stable = bulkInvoiceRequestId(obligation);
    const findFirst = jest.fn().mockResolvedValue({ id: stable });

    await expect(
      resolveBulkInvoiceRequestId({ invoices: { findFirst } } as never, {
        ...obligation,
        feeStructures: [
          { id: 'fee-a', amount: 100 },
          { id: 'fee-b', amount: 200 },
        ],
      }),
    ).resolves.toBe(stable);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('recovers only a live same-tenant row after a stable-PK conflict', async () => {
    const requestId = bulkInvoiceRequestId(obligation);
    const findFirst = jest.fn().mockResolvedValue({ id: requestId });
    const conflict = new Prisma.PrismaClientKnownRequestError('duplicate', {
      code: 'P2002',
      clientVersion: 'test',
    });

    await expect(
      isBulkInvoiceReplay(
        replayPrisma(findFirst) as never,
        'tenant-1',
        requestId,
        conflict,
      ),
    ).resolves.toBe(true);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: requestId,
        tenant_id: 'tenant-1',
        deleted_at: null,
        status: { notIn: ['cancelled', 'void', 'refunded'] },
      },
      select: { id: true },
    });
  });

  it('does not reinterpret an unrelated error as an idempotent replay', async () => {
    const findFirst = jest.fn();

    await expect(
      isBulkInvoiceReplay(
        replayPrisma(findFirst) as never,
        'tenant-1',
        bulkInvoiceRequestId(obligation),
        new Error('database unavailable'),
      ),
    ).resolves.toBe(false);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('does not count a cancelled invoice as a successful replay', async () => {
    const requestId = bulkInvoiceRequestId(obligation);
    const findFirst = jest
      .fn()
      .mockImplementation(({ where }) =>
        Promise.resolve(
          where.status?.notIn?.includes('cancelled')
            ? null
            : { id: requestId, status: 'cancelled' },
        ),
      );
    const conflict = new Prisma.PrismaClientKnownRequestError('duplicate', {
      code: 'P2002',
      clientVersion: 'test',
    });

    await expect(
      isBulkInvoiceReplay(
        replayPrisma(findFirst) as never,
        'tenant-1',
        requestId,
        conflict,
      ),
    ).resolves.toBe(false);
  });

  it('never acknowledges a same-tenant relation-poisoned conflict winner', async () => {
    const requestId = bulkInvoiceRequestId(obligation);
    const findFirst = jest.fn().mockResolvedValue({ id: requestId });
    const conflict = new Prisma.PrismaClientKnownRequestError('duplicate', {
      code: 'P2002',
      clientVersion: 'test',
    });

    await expect(
      isBulkInvoiceReplay(
        replayPrisma(findFirst, true) as never,
        'tenant-1',
        requestId,
        conflict,
      ),
    ).resolves.toBe(false);
    expect(findFirst).not.toHaveBeenCalled();
  });
});
