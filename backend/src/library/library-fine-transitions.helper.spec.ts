import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  markLibraryFinePaid,
  markLibraryFineWaived,
} from './library-fine-transitions.helper';

describe('library fine transitions', () => {
  const tenantWide = { tenantWide: true, organizationIds: [] };
  it('marks the fine and linked borrowing paid in the same transaction', async () => {
    const fineFindFirst = jest
      .fn()
      .mockResolvedValueOnce({
        id: 'fine-1',
        borrowing_id: 'loan-1',
        library_borrowings: { library_books: { organization_id: 'org-1' } },
      })
      .mockResolvedValueOnce({ id: 'fine-1', status: 'paid' });
    const fineUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const borrowingUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const tx = {
      library_fines: {
        findFirst: fineFindFirst,
        updateMany: fineUpdateMany,
      },
      library_borrowings: { updateMany: borrowingUpdateMany },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as unknown as PrismaService;

    await expect(
      markLibraryFinePaid(prisma, 'fine-1', 'tenant-1', tenantWide),
    ).resolves.toEqual({ id: 'fine-1', status: 'paid' });

    expect(borrowingUpdateMany).toHaveBeenCalledWith({
      where: {
        id: 'loan-1',
        tenant_id: 'tenant-1',
        // Scope is the book school or, for a copy-bound loan with no book, the copy school.
        OR: [
          { library_books: {} },
          { book_id: null, library_copies: { is: {} } },
        ],
      },
      data: { fine_paid: true, updated_at: expect.any(Date) },
    });
    expect((prisma.$transaction as jest.Mock).mock.calls).toHaveLength(1);
  });

  it('keeps the pending compare-and-set guard ahead of borrowing settlement', async () => {
    const borrowingUpdateMany = jest.fn();
    const tx = {
      library_fines: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'fine-1',
          borrowing_id: 'loan-1',
          library_borrowings: { library_books: { organization_id: 'org-1' } },
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      library_borrowings: { updateMany: borrowingUpdateMany },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as unknown as PrismaService;

    await expect(
      markLibraryFinePaid(prisma, 'fine-1', 'tenant-1', tenantWide),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(borrowingUpdateMany).not.toHaveBeenCalled();
  });

  it('records the authenticated waiver actor in the guarded transition', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const tx = {
      library_fines: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce({
            id: 'fine-1',
            library_borrowings: { library_books: { organization_id: 'org-1' } },
          })
          .mockResolvedValueOnce({ id: 'fine-1', status: 'waived' }),
        updateMany,
      },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      library_fines: tx.library_fines,
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as unknown as PrismaService;

    await markLibraryFineWaived(
      prisma,
      'fine-1',
      'tenant-1',
      'hardship',
      'librarian-1',
      tenantWide,
    );

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'fine-1',
        tenant_id: 'tenant-1',
        status: 'pending',
        library_borrowings: {
          OR: [
            { library_books: {} },
            { book_id: null, library_copies: { is: {} } },
          ],
        },
      },
      data: {
        status: 'waived',
        waived_by: 'librarian-1',
        waived_reason: 'hardship',
        updated_at: expect.any(Date),
      },
    });
  });
});
