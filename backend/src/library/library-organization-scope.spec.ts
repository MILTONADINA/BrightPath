import { Prisma } from '@prisma/client';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LibraryBooksService } from './library-books.service';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { LibraryCirculationService } from './library-circulation.service';
import {
  assertBorrowerInBookOrganization,
  resolveLibraryWriteOrganization,
} from './library-organization-scope.helper';
import { double } from '../../test/support/test-double';

// PENDING-MIGRATION-COVERAGE: library_copies @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_loans @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_obligations @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_intents @ 20261027000100_bpa_library.sql

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A = '33333333-3333-4333-8333-333333333333';
const SCHOOL_B = '44444444-4444-4444-8444-444444444444';
const BOOK = '55555555-5555-4555-8555-555555555555';
const STUDENT = '66666666-6666-4666-8666-666666666666';
const COPY = '88888888-8888-4888-8888-888888888888';
const LOAN = '99999999-9999-4999-8999-999999999999';
const FINE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const INTENT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

// A NULL school is never a wildcard and these columns are NOT NULL, so a
// school-bound caller's predicate is the school list alone (a `null` arm would
// be rejected by Prisma on a required field - see library-scope-predicate.spec).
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
    const prisma = double<PrismaService>({
      user_roles: roleRows(),
      library_books: { findMany, findFirst },
    });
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
    const prisma = double<PrismaService>({
      user_roles: roleRows(),
      $transaction: jest.fn(async (callback: (tx: object) => unknown) =>
        callback(tx),
      ),
    });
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
    const prisma = double<PrismaService>({
      user_roles: roleRows(),
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      library_books: { count: booksCount, aggregate: booksAggregate },
      library_borrowings: { count: borrowingsCount, groupBy },
      library_fines: { aggregate: finesAggregate },
    });

    await new LibraryBooksService(prisma).getLibraryStats(TENANT, ACTOR);
    expect(booksCount).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, is_active: true, ...bookScope },
    });
    expect(
      borrowingsCount.mock.calls.every(
        ([arg]) =>
          JSON.stringify(arg.where.library_books) === JSON.stringify(bookScope),
      ),
    ).toBe(true);
    expect(finesAggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          library_borrowings: { library_books: bookScope },
        }),
      }),
    );
    expect(groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ library_books: bookScope }),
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
    const prisma = double<PrismaService>({
      user_roles: roleRows(),
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      $transaction: jest.fn(async (callback: (tx: object) => unknown) =>
        callback(tx),
      ),
    });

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
    const prisma = double<PrismaService>({
      user_roles: roleRows(),
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      library_borrowings: { findMany: rootFindMany },
      $transaction: jest.fn(async (callback: (tx: object) => unknown) =>
        callback(tx),
      ),
    });
    const service = new LibraryBorrowingsService(prisma);

    await service.findBorrowings(TENANT, ACTOR);
    expect(rootFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, library_books: bookScope },
      }),
    );
    await expect(
      service.returnBook('77777777-7777-4777-8777-777777777777', TENANT, ACTOR),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(txFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ library_books: bookScope }),
      }),
    );
  });

  it('scopes claim and fine lists to the caller school', async () => {
    const reservationFindMany = jest.fn().mockResolvedValue([]);
    const fineFindMany = jest.fn().mockResolvedValue([]);
    const prisma = double<PrismaService>({
      user_roles: roleRows(),
      library_reservations: {
        findMany: reservationFindMany,
        count: jest.fn().mockResolvedValue(0),
      },
      library_fines: { findMany: fineFindMany },
    });
    const service = new LibraryCirculationService(prisma);

    await service.findReservations(TENANT, ACTOR);
    await service.findFines(TENANT, ACTOR);
    expect(reservationFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, target_kind: { not: null }, ...bookScope },
      }),
    );
    expect(fineFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          library_borrowings: { library_books: bookScope },
        },
      }),
    );
  });

  it('binds reservation creation and cancellation to the target school', async () => {
    const studentFindFirst = jest.fn().mockResolvedValue(null);
    const copyFindFirst = jest
      .fn()
      .mockResolvedValue({ organization_id: SCHOOL_A });
    const reservationFindFirst = jest.fn().mockResolvedValue({
      id: 'reservation-1',
      organization_id: SCHOOL_A,
      target_kind: 'COPY',
      target_id: COPY,
      student_id: STUDENT,
      staff_id: null,
      expiry_date: new Date('2026-10-11T00:00:00.000Z'),
      status: 'active',
    });
    // Already released: the status compare-and-set finds nothing to move.
    const reservationUpdateMany = jest.fn().mockResolvedValue({ count: 0 });
    const tx = {
      library_intents: { create: jest.fn(), updateMany: jest.fn() },
      library_reservations: {
        updateMany: reservationUpdateMany,
        findFirst: reservationFindFirst,
      },
    };
    const prisma = double<PrismaService>({
      user_roles: roleRows(),
      students: { findFirst: studentFindFirst },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      library_copies: { findFirst: copyFindFirst },
      library_intents: { findFirst: jest.fn().mockResolvedValue(null) },
      library_reservations: { findFirst: reservationFindFirst },
      $transaction: jest.fn(async (callback: (tx: object) => unknown) =>
        callback(tx),
      ),
    });
    const service = new LibraryCirculationService(prisma);
    const actor = { tenantId: TENANT, userId: ACTOR };

    await expect(
      service.reserve(actor, {
        intent_id: INTENT,
        target_kind: 'COPY',
        target_id: COPY,
        borrower_type: 'student',
        borrower_id: STUDENT,
        expires_at: new Date(Date.now() + 86_400_000).toISOString(),
      } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    // The target is resolved inside the caller's schools...
    expect(copyFindFirst).toHaveBeenCalledWith({
      where: { id: COPY, tenant_id: TENANT, ...bookScope },
      select: { organization_id: true },
    });
    // ...and the borrower must belong to the TARGET's school.
    expect(studentFindFirst).toHaveBeenLastCalledWith({
      where: {
        id: STUDENT,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        deleted_at: null,
      },
      select: { id: true },
    });

    await service.cancelReservation(actor, 'reservation-1', INTENT);
    expect(reservationFindFirst).toHaveBeenCalledWith({
      where: {
        id: 'reservation-1',
        tenant_id: TENANT,
        target_kind: { not: null },
        ...bookScope,
      },
    });
    expect(reservationUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'reservation-1',
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          status: 'active',
        },
      }),
    );
  });

  it('reads fine sources and decides appeals only inside the actor schools', async () => {
    const loanFindFirst = jest.fn().mockResolvedValue(null);
    const fineFindFirst = jest.fn().mockResolvedValue(null);
    const prisma = double<PrismaService>({
      user_roles: {
        findMany: jest.fn().mockResolvedValue([
          { role: 'librarian', organization_id: SCHOOL_A },
          { role: 'principal', organization_id: SCHOOL_A },
        ]),
      },
      library_loans: { findFirst: loanFindFirst },
      library_fine_obligations: { findFirst: fineFindFirst },
    });
    const service = new LibraryCirculationService(prisma);
    const actor = { tenantId: TENANT, userId: ACTOR };

    await expect(
      service.assessFine(actor, {
        intent_id: INTENT,
        source_kind: 'LOAN',
        source_id: LOAN,
        amount_minor: 100,
        currency: 'KES',
        policy_version: '2026-T1',
      } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(loanFindFirst).toHaveBeenCalledWith({
      where: { id: LOAN, tenant_id: TENANT, ...bookScope },
    });

    await expect(
      service.decideAppeal(actor, FINE, {
        intent_id: INTENT,
        decision: 'UPHOLD',
        reasoning: 'Reviewed',
      } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(fineFindFirst).toHaveBeenCalledWith({
      where: { id: FINE, tenant_id: TENANT, ...bookScope },
    });
  });

  it('refuses a desk role the decide-appeal capability before reading any fine', async () => {
    const fineFindFirst = jest.fn();
    const prisma = double<PrismaService>({
      user_roles: roleRows(), // librarian in school A only
      library_fine_obligations: { findFirst: fineFindFirst },
    });
    const service = new LibraryCirculationService(prisma);

    await expect(
      service.decideAppeal({ tenantId: TENANT, userId: ACTOR }, FINE, {
        intent_id: INTENT,
        decision: 'REVERSE',
        reasoning: 'Reviewed',
      } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fineFindFirst).not.toHaveBeenCalled();
  });

  it('resolves a borrower only inside a named school, student or staff', async () => {
    const students = {
      findFirst: jest.fn().mockResolvedValue({ id: STUDENT }),
    };
    const staff = { findFirst: jest.fn().mockResolvedValue(null) };
    const client = { students, staff } as never;

    await expect(
      assertBorrowerInBookOrganization(client, STUDENT, TENANT, 'student', ''),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(students.findFirst).not.toHaveBeenCalled();

    await expect(
      assertBorrowerInBookOrganization(
        client,
        STUDENT,
        TENANT,
        'student',
        SCHOOL_A,
      ),
    ).resolves.toBeUndefined();
    await expect(
      assertBorrowerInBookOrganization(
        client,
        STUDENT,
        TENANT,
        'staff',
        SCHOOL_A,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(staff.findFirst).toHaveBeenCalledWith({
      where: {
        id: STUDENT,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        deleted_at: null,
      },
      select: { id: true },
    });
  });
});

describe('BPA-LIBRARY pending-migration fixtures', () => {
  it('[PENDING MIGRATION — NOT DEPLOYED: library_copies] [PENDING MIGRATION — NOT DEPLOYED: library_loans] [PENDING MIGRATION — NOT DEPLOYED: library_fine_obligations] [PENDING MIGRATION — NOT DEPLOYED: library_intents] every table this fixture models is a real Prisma model', () => {
    const models = Object.values(Prisma.ModelName) as string[];
    for (const name of [
      'library_copies',
      'library_loans',
      'library_fine_obligations',
      'library_intents',
    ])
      expect(models).toContain(name);
  });
});

describe('resolveLibraryWriteOrganization treats an empty school as named, not absent', () => {
  it('rejects an empty requested school instead of choosing one for the caller', async () => {
    const findFirst = jest.fn();
    const prisma = double<PrismaService>({
      organizations: { findFirst },
      user_roles: roleRows(),
    });
    await expect(
      resolveLibraryWriteOrganization(
        prisma,
        TENANT,
        ACTOR,
        'library.catalogue.write',
        '',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(findFirst).not.toHaveBeenCalled();
  });
});
