import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  allocateLibraryBookCopy,
  assertBookReservable,
  assertBorrowerInTenant,
  BorrowerClient,
  findOrCreateActiveReservation,
  lockLiveLibraryBorrower,
  normalizeBookStockOnCreate,
} from './library.helpers';

describe('library.helpers — new-book stock normalization', () => {
  const base = {
    tenant_id: 'tenant-1',
    organization_id: 'org-1',
    title: 'Things Fall Apart',
    category: 'fiction',
  };

  it('makes every newly catalogued copy available when availability is omitted', () => {
    expect(normalizeBookStockOnCreate({ ...base, total_copies: 12 })).toEqual(
      expect.objectContaining({ total_copies: 12, available_copies: 12 }),
    );
  });

  it('caps client-supplied phantom availability at the real copy total', () => {
    expect(
      normalizeBookStockOnCreate({
        ...base,
        total_copies: 2,
        available_copies: 9,
      }),
    ).toEqual(
      expect.objectContaining({ total_copies: 2, available_copies: 2 }),
    );
  });
});

describe('library.helpers — assertBorrowerInTenant (R9-05)', () => {
  function makeClient(): {
    client: BorrowerClient;
    studentsFindFirst: jest.Mock;
    staffFindFirst: jest.Mock;
  } {
    const studentsFindFirst = jest.fn();
    const staffFindFirst = jest.fn();
    const client = {
      students: { findFirst: studentsFindFirst },
      staff: { findFirst: staffFindFirst },
    } as unknown as BorrowerClient;
    return { client, studentsFindFirst, staffFindFirst };
  }

  it('resolves a student borrower against the students table, tenant-scoped', async () => {
    const { client, studentsFindFirst, staffFindFirst } = makeClient();
    studentsFindFirst.mockResolvedValue({ id: 's-1' });

    await expect(
      assertBorrowerInTenant(client, 's-1', 'tenant-1', 'student'),
    ).resolves.toBeUndefined();

    expect(studentsFindFirst).toHaveBeenCalledWith({
      where: { id: 's-1', tenant_id: 'tenant-1', deleted_at: null },
      select: { id: true },
    });
    expect(staffFindFirst).not.toHaveBeenCalled();
  });

  it('resolves a staff borrower against the staff table, tenant-scoped', async () => {
    const { client, studentsFindFirst, staffFindFirst } = makeClient();
    staffFindFirst.mockResolvedValue({ id: 'st-1' });

    await expect(
      assertBorrowerInTenant(client, 'st-1', 'tenant-1', 'staff'),
    ).resolves.toBeUndefined();

    expect(staffFindFirst).toHaveBeenCalledWith({
      where: { id: 'st-1', tenant_id: 'tenant-1', deleted_at: null },
      select: { id: true },
    });
    expect(studentsFindFirst).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when the student borrower is foreign/missing', async () => {
    const { client, studentsFindFirst } = makeClient();
    studentsFindFirst.mockResolvedValue(null);

    await expect(
      assertBorrowerInTenant(client, 'foreign', 'tenant-1', 'student'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('throws NotFoundException when the staff borrower is foreign/missing', async () => {
    const { client, staffFindFirst } = makeClient();
    staffFindFirst.mockResolvedValue(null);

    await expect(
      assertBorrowerInTenant(client, 'foreign', 'tenant-1', 'staff'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('library.helpers — race-safe copy allocation', () => {
  it('locks stock through the decrement before checking for an open duplicate', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const findFirst = jest.fn().mockResolvedValue(null);
    const client = {
      library_books: { updateMany },
      library_borrowings: { findFirst },
    } as any;

    await allocateLibraryBookCopy(
      client,
      'book-1',
      'student-1',
      'tenant-1',
      'org-1',
    );

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'book-1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        is_active: true,
        available_copies: { gt: 0 },
      },
      data: { available_copies: { decrement: 1 } },
    });
    expect(updateMany.mock.invocationCallOrder[0]).toBeLessThan(
      findFirst.mock.invocationCallOrder[0],
    );
  });

  it('rejects the second open loan after acquiring the title lock', async () => {
    const client = {
      library_books: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      library_borrowings: {
        findFirst: jest.fn().mockResolvedValue({ id: 'loan-1' }),
      },
    } as any;

    await expect(
      allocateLibraryBookCopy(
        client,
        'book-1',
        'student-1',
        'tenant-1',
        'org-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('library.helpers — live borrower row lock', () => {
  it('locks the correct polymorphic borrower table', async () => {
    const queryRaw = jest.fn((query) =>
      query.strings.join('').includes('public.staff')
        ? Promise.resolve([{ id: 'staff-1' }])
        : Promise.resolve([]),
    );
    const client = { $queryRaw: queryRaw } as any;

    await expect(
      lockLiveLibraryBorrower(client, 'staff-1', 'tenant-1', 'staff', 'org-1'),
    ).resolves.toBeUndefined();
    await expect(
      lockLiveLibraryBorrower(
        client,
        'student-1',
        'tenant-1',
        'student',
        'org-1',
      ),
    ).rejects.toThrow('Borrower not found');

    expect(queryRaw.mock.calls[0][0].strings.join('')).toContain(
      'FROM public.staff',
    );
    expect(queryRaw.mock.calls[1][0].strings.join('')).toContain(
      'FROM public.students',
    );
    expect(queryRaw.mock.calls[0][0].strings.join('')).toContain('FOR UPDATE');
  });
});

describe('library.helpers — reservation lifecycle', () => {
  it('rejects a retired title without treating zero availability as unreservable', () => {
    expect(() => assertBookReservable({ is_active: false })).toThrow(
      BadRequestException,
    );
    expect(() => assertBookReservable({ is_active: true })).not.toThrow();
  });

  it('expires a stale active hold before creating a fresh reservation', async () => {
    let staleActiveExists = true;
    const updateMany = jest.fn().mockImplementation(() => {
      staleActiveExists = false;
      return { count: 1 };
    });
    const findFirst = jest
      .fn()
      .mockImplementation(() =>
        staleActiveExists ? { id: 'expired-reservation' } : null,
      );
    const create = jest.fn().mockResolvedValue({ id: 'fresh-reservation' });
    const tx = {
      library_reservations: { updateMany, findFirst, create },
      audit_logs: { create: jest.fn() },
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ id: 'student-1' }])
        .mockResolvedValueOnce([{ is_active: true }]),
    };
    const prisma = {
      $transaction: jest.fn(async (callback) => callback(tx)),
      library_reservations: { findFirst: jest.fn() },
    } as unknown as PrismaService;

    await expect(
      findOrCreateActiveReservation(prisma, {
        bookId: 'book-1',
        studentId: 'student-1',
        tenantId: 'tenant-1',
        organizationId: 'org-1',
      }),
    ).resolves.toEqual({ id: 'fresh-reservation' });
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        book_id: 'book-1',
        student_id: 'student-1',
        status: 'active',
        expiry_date: { lte: expect.any(Date) },
        tenant_id: 'tenant-1',
      },
      data: { status: 'expired', updated_at: expect.any(Date) },
    });
  });

  it('re-checks the title under the reservation transaction lock', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ id: 'student-1' }])
        .mockResolvedValueOnce([{ is_active: false }]),
      library_reservations: {
        updateMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (callback) => callback(tx)),
      library_reservations: { findFirst: jest.fn() },
    } as unknown as PrismaService;

    await expect(
      findOrCreateActiveReservation(prisma, {
        bookId: 'book-1',
        studentId: 'student-1',
        tenantId: 'tenant-1',
        organizationId: 'org-1',
      }),
    ).rejects.toThrow('retired');
    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    expect(tx.library_reservations.updateMany).not.toHaveBeenCalled();
    expect(tx.library_reservations.create).not.toHaveBeenCalled();
  });

  it('rejects a student withdrawn after the pre-transaction check', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValueOnce([]),
      library_reservations: {
        updateMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (callback) => callback(tx)),
      library_reservations: { findFirst: jest.fn() },
    } as unknown as PrismaService;

    await expect(
      findOrCreateActiveReservation(prisma, {
        bookId: 'book-1',
        studentId: 'student-1',
        tenantId: 'tenant-1',
        organizationId: 'org-1',
      }),
    ).rejects.toThrow('Borrower not found');
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(tx.library_reservations.updateMany).not.toHaveBeenCalled();
    expect(tx.library_reservations.create).not.toHaveBeenCalled();
  });
});
