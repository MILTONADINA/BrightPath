import { Prisma } from '@prisma/client';
import {
  bulkInvoiceRequestId,
  isBulkInvoiceReplay,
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
        { invoices: { findFirst } } as never,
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
      },
      select: { id: true },
    });
  });

  it('does not reinterpret an unrelated error as an idempotent replay', async () => {
    const findFirst = jest.fn();

    await expect(
      isBulkInvoiceReplay(
        { invoices: { findFirst } } as never,
        'tenant-1',
        bulkInvoiceRequestId(obligation),
        new Error('database unavailable'),
      ),
    ).resolves.toBe(false);
    expect(findFirst).not.toHaveBeenCalled();
  });
});
