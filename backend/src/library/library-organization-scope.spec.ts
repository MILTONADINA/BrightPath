import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LibraryBooksService } from './library-books.service';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { LibraryCirculationService } from './library-circulation.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A = '33333333-3333-4333-8333-333333333333';
const SCHOOL_B = '44444444-4444-4444-8444-444444444444';
const BOOK = '55555555-5555-4555-8555-555555555555';
const STUDENT = '66666666-6666-4666-8666-666666666666';

// library_books.organization_id is REQUIRED: no `organization_id: null` branch.
const bookScope = { organization_id: { in: [SCHOOL_A] } };

const roleRows = () => ({
  findMany: jest
    .fn()
    .mockResolvedValue([{ role: 'librarian', organization_id: SCHOOL_A }]),
});

describe('library school isolation (INV-TENANCY-002)', () => {
  it('composes actor school scope into complete catalogue and direct reads', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = {
      user_roles: roleRows(),
      library_books: { findMany, findFirst },
    } as unknown as PrismaService;
    const service = new LibraryBooksService(prisma);

    await service.findAllBooks(TENANT, ACTOR, { search: 'river' });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          is_active: true,
          ...bookScope,
          OR: expect.any(Array),
        }),
      }),
    );

    await expect(
      service.findBookById(BOOK, TENANT, ACTOR),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: BOOK, tenant_id: TENANT, ...bookScope },
    });
  });

  it('rejects school-B book update/delete after the row lock', async () => {
    const update = jest.fn();
    const deleteMany = jest.fn();
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: BOOK,
          total_copies: 2,
          available_copies: 2,
          organization_id: SCHOOL_B,
        },
      ]),
      library_books: { update, deleteMany },
    };
    const prisma = {
      user_roles: roleRows(),
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as unknown as PrismaService;
    const service = new LibraryBooksService(prisma);

    await expect(
      service.updateBook(BOOK, TENANT, ACTOR, { title: 'Denied' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.deleteBook(BOOK, TENANT, ACTOR),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(update).not.toHaveBeenCalled();
    expect(deleteMany).not.toHaveBeenCalled();
  });

  it('scopes every dashboard aggregate through the catalogue school', async () => {
    const booksCount = jest.fn().mockResolvedValue(2);
    const borrowingsCount = jest.fn().mockResolvedValue(1);
    const finesAggregate = jest.fn().mockResolvedValue({
      _sum: { amount: 0 },
      _count: 0,
    });
    const booksAggregate = jest
      .fn()
      .mockResolvedValue({ _sum: { total_copies: 2, available_copies: 1 } });
    const groupBy = jest.fn().mockResolvedValue([]);
    const prisma = {
      user_roles: roleRows(),
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      library_books: { count: booksCount, aggregate: booksAggregate },
      library_borrowings: { count: borrowingsCount, groupBy },
      library_fines: { aggregate: finesAggregate },
    } as unknown as PrismaService;

    await new LibraryBooksService(prisma).getLibraryStats(TENANT, ACTOR);
    expect(booksCount).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, is_active: true, ...bookScope },
    });
    expect(
      borrowingsCount.mock.calls.every(
        ([arg]) =>
          JSON.stringify(
            arg.where.library_books ?? arg.where.OR?.[0]?.library_books,
          ) === JSON.stringify(bookScope),
      ),
    ).toBe(true);
    expect(finesAggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          library_borrowings: {
            OR: expect.arrayContaining([
              expect.objectContaining({ library_books: bookScope }),
            ]),
          },
        }),
      }),
    );
    expect(groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            expect.objectContaining({ library_books: bookScope }),
          ]),
        }),
      }),
    );
  });

  it('requires the borrower to belong to the scoped book school', async () => {
    const studentFindFirst = jest.fn().mockResolvedValue(null);
    const create = jest.fn();
    const tx = {
      library_books: {
        findFirst: jest.fn().mockResolvedValue({
          id: BOOK,
          organization_id: SCHOOL_A,
          available_copies: 1,
          is_active: true,
        }),
      },
      students: { findFirst: studentFindFirst },
      staff: { findFirst: jest.fn() },
      library_borrowings: { create },
    };
    const prisma = {
      user_roles: roleRows(),
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as unknown as PrismaService;

    await expect(
      new LibraryBorrowingsService(prisma).borrowBook({
        bookId: BOOK,
        borrowerId: STUDENT,
        borrowerType: 'student',
        tenantId: TENANT,
        dueDate: new Date('2026-09-01'),
        issuedBy: ACTOR,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(studentFindFirst).toHaveBeenCalledWith({
      where: {
        id: STUDENT,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        deleted_at: null,
      },
      select: { id: true },
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('scopes complete borrowing reads and return authorization by book', async () => {
    const rootFindMany = jest.fn().mockResolvedValue([]);
    const txFindFirst = jest.fn().mockResolvedValue(null);
    const tx = { library_borrowings: { findFirst: txFindFirst } };
    const prisma = {
      user_roles: roleRows(),
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      library_borrowings: { findMany: rootFindMany },
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as unknown as PrismaService;
    const service = new LibraryBorrowingsService(prisma);

    await service.findBorrowings(TENANT, ACTOR);
    expect(rootFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          OR: expect.arrayContaining([
            expect.objectContaining({ library_books: bookScope }),
          ]),
        },
      }),
    );
    await expect(
      service.returnBook('77777777-7777-4777-8777-777777777777', TENANT, ACTOR),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(txFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            expect.objectContaining({ library_books: bookScope }),
          ]),
        }),
      }),
    );
  });

  it('scopes reservation and fine lists through their book relation', async () => {
    const reservationFindMany = jest.fn().mockResolvedValue([]);
    const fineFindMany = jest.fn().mockResolvedValue([]);
    const prisma = {
      user_roles: roleRows(),
      library_reservations: { findMany: reservationFindMany },
      library_fines: { findMany: fineFindMany },
    } as unknown as PrismaService;
    const service = new LibraryCirculationService(prisma, {} as never);

    await service.findReservations(TENANT, ACTOR);
    await service.findFines(TENANT, ACTOR);
    expect(reservationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          OR: expect.arrayContaining([
            expect.objectContaining({ library_books: bookScope }),
          ]),
        },
      }),
    );
    expect(fineFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          library_borrowings: {
            OR: expect.arrayContaining([
              expect.objectContaining({ library_books: bookScope }),
            ]),
          },
        },
      }),
    );
  });

  it('binds reservation creation and cancellation to the book school', async () => {
    const studentFindFirst = jest.fn().mockResolvedValue(null);
    const reservationFindFirst = jest.fn().mockResolvedValue({
      id: 'reservation-1',
      book_id: BOOK,
      student_id: STUDENT,
      status: 'active',
      library_books: { organization_id: SCHOOL_A },
    });
    const reservationUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const libraryReservations = {
      findFirst: reservationFindFirst,
      updateMany: reservationUpdateMany,
    };
    const tx = {
      library_reservations: libraryReservations,
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      user_roles: roleRows(),
      students: { findFirst: studentFindFirst },
      library_reservations: libraryReservations,
      $transaction: jest.fn(async (callback) => callback(tx)),
    } as unknown as PrismaService;
    const books = {
      findBookById: jest.fn().mockResolvedValue({
        id: BOOK,
        organization_id: SCHOOL_A,
        is_active: true,
      }),
    };
    const service = new LibraryCirculationService(prisma, books as never);

    await expect(
      service.createReservation({
        bookId: BOOK,
        studentId: STUDENT,
        tenantId: TENANT,
        userId: ACTOR,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(studentFindFirst).toHaveBeenCalledWith({
      where: {
        id: STUDENT,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        deleted_at: null,
      },
      select: { id: true },
    });

    await service.cancelReservation('reservation-1', TENANT, ACTOR);
    expect(reservationFindFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            expect.objectContaining({ library_books: bookScope }),
          ]),
        }),
      }),
    );
    expect(reservationUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            expect.objectContaining({ library_books: bookScope }),
          ]),
        }),
      }),
    );
  });

  it('keeps school scope on fine pay and waiver compare-and-set writes', async () => {
    const fineFindFirst = jest.fn().mockResolvedValue({
      id: 'fine-1',
      borrowing_id: 'loan-1',
      library_borrowings: {
        library_books: { organization_id: SCHOOL_A },
      },
    });
    const fineUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const borrowingUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma: any = {
      user_roles: roleRows(),
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      library_fines: {
        findFirst: fineFindFirst,
        updateMany: fineUpdateMany,
      },
      library_borrowings: { updateMany: borrowingUpdateMany },
      audit_logs: { create: jest.fn() },
    };
    prisma.$transaction = jest.fn(async (callback) => callback(prisma));
    const service = new LibraryCirculationService(prisma, {} as never);

    await service.payFine('fine-1', TENANT, ACTOR);
    expect(fineUpdateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          library_borrowings: {
            OR: expect.arrayContaining([
              expect.objectContaining({ library_books: bookScope }),
            ]),
          },
        }),
      }),
    );
    expect(borrowingUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            expect.objectContaining({ library_books: bookScope }),
          ]),
        }),
      }),
    );

    fineFindFirst.mockClear();
    fineUpdateMany.mockClear();
    await service.waiveFine('fine-1', TENANT, 'hardship', ACTOR);
    expect(fineUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          library_borrowings: {
            OR: expect.arrayContaining([
              expect.objectContaining({ library_books: bookScope }),
            ]),
          },
        }),
      }),
    );
  });
});
