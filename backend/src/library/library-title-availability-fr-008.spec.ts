import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LibraryTitlesService } from './library-titles.service';
import { withDerivedAvailability } from './library-title-availability.helper';
import { LibraryBooksService } from './library-books.service';
import { readLibraryStats } from './library-stats.helper';

const TENANT = 'a0000000-0000-4000-8000-000000000001';
const SCHOOL = 'b0000000-0000-4000-8000-000000000001';
const TITLE_1 = 'c0000000-0000-4000-8000-000000000001';
const TITLE_2 = 'c0000000-0000-4000-8000-000000000002';
const ACTOR = 'd0000000-0000-4000-8000-000000000001';

function prismaWith(queryRaw: jest.Mock): PrismaService {
  // Only the delegates these paths read are present on the stub.
  return Object.assign(Object.create(PrismaService.prototype), {
    $queryRaw: queryRaw,
  });
}

/**
 * FR-008 (BP-LIBRARY-CUSTODY-001). A title's availability is derived from its
 * copies, open loans and active reservations in one scoped read; it is never a
 * typed counter on the title.
 */
describe('FR-008 title availability is derived from copies, loans and reservations', () => {
  it('FR-008 attaches copies_total and copies_available from the derived read and zeros for a title with no copy', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([
        { title_id: TITLE_1, copies_total: 3, copies_available: 1 },
      ]);
    const titles = [
      { id: TITLE_1, organization_id: SCHOOL, title: 'Atlas' },
      { id: TITLE_2, organization_id: SCHOOL, title: 'Biology' },
    ];
    const out = await withDerivedAvailability(
      prismaWith(queryRaw),
      TENANT,
      titles,
    );
    expect(out).toEqual([
      { ...titles[0], copies_total: 3, copies_available: 1 },
      { ...titles[1], copies_total: 0, copies_available: 0 },
    ]);
  });

  it('FR-008 the derivation reads only the caller tenant, only live copies and excludes open loans and unexpired reservations', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    await withDerivedAvailability(prismaWith(queryRaw), TENANT, [
      { id: TITLE_1, organization_id: SCHOOL },
    ]);
    const query = queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(query.values).toEqual(expect.arrayContaining([TENANT, TITLE_1]));
    const text = query.sql.replace(/\s+/g, ' ');
    expect(text).toContain('c.tenant_id = ?::uuid');
    expect(text).toContain('c.retired_at IS NULL');
    expect(text).toContain("c.status = 'available'");
    expect(text).toContain('b.returned_date IS NULL');
    expect(text).toContain("r.status = 'active'");
    expect(text).toContain('r.expiry_date > now()');
    expect(text).toContain('t.organization_id = c.organization_id');
    expect(text).not.toMatch(/available_copies|total_copies/);
  });

  it('FR-008 an empty page reads nothing', async () => {
    const queryRaw = jest.fn();
    await expect(
      withDerivedAvailability(prismaWith(queryRaw), TENANT, []),
    ).resolves.toEqual([]);
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('FR-008 the title read route returns the derived availability and a foreign title stays absent', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([
        { title_id: TITLE_1, copies_total: 2, copies_available: 2 },
      ]);
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({
        id: TITLE_1,
        organization_id: SCHOOL,
        title: 'Atlas',
      })
      .mockResolvedValueOnce(null);
    const prisma = Object.assign(prismaWith(queryRaw), {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'librarian', organization_id: SCHOOL }]),
      },
      library_titles: { findFirst },
    });
    const service = new LibraryTitlesService(prisma);
    await expect(
      service.getTitle(TITLE_1, TENANT, ACTOR),
    ).resolves.toMatchObject({
      id: TITLE_1,
      copies_total: 2,
      copies_available: 2,
    });
    await expect(
      service.getTitle(TITLE_2, TENANT, ACTOR),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
    });
  });

  it('FR-008 the dashboard stats derive copy totals from copies in the actor school, not from counters', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ copies_total: 4, copies_available: 1 }]);
    const prisma = Object.assign(prismaWith(queryRaw), {
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      library_books: { count: jest.fn().mockResolvedValue(2) },
      library_borrowings: {
        count: jest.fn().mockResolvedValue(0),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      library_fines: {
        aggregate: jest
          .fn()
          .mockResolvedValue({ _sum: { amount: null }, _count: 0 }),
      },
    });

    const stats = await readLibraryStats(prisma, TENANT, {
      tenantWide: false,
      organizationIds: [SCHOOL],
    });

    expect(stats).toMatchObject({
      totalBooks: 4,
      availableBooks: 1,
      issuedBooks: 3,
    });
    expect(prisma).not.toHaveProperty('library_books.aggregate');
    const query = queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(query.values).toEqual(expect.arrayContaining([TENANT, SCHOOL]));
    const text = query.sql.replace(/\s+/g, ' ');
    expect(text).toContain('c.tenant_id = ?::uuid');
    expect(text).toContain('c.organization_id IN');
    expect(text).toContain("c.status = 'available'");
    expect(text).not.toMatch(/available_copies|total_copies/);
  });

  it('FR-008 the book list derives availability per linked title and the available filter uses it, not the counter', async () => {
    const books = [
      {
        id: 'book-1',
        organization_id: SCHOOL,
        title_id: TITLE_1,
        total_copies: 9,
        available_copies: 9,
      },
      {
        id: 'book-2',
        organization_id: SCHOOL,
        title_id: TITLE_2,
        total_copies: 9,
        available_copies: 9,
      },
      {
        id: 'book-3',
        organization_id: SCHOOL,
        title_id: null,
        total_copies: 5,
        available_copies: 5,
      },
    ];
    const findMany = jest.fn().mockResolvedValue(books);
    const queryRaw = jest.fn().mockResolvedValue([
      { title_id: TITLE_1, copies_total: 2, copies_available: 1 },
      { title_id: TITLE_2, copies_total: 1, copies_available: 0 },
    ]);
    const prisma = Object.assign(prismaWith(queryRaw), {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'librarian', organization_id: SCHOOL }]),
      },
      library_books: { findMany },
    });
    const service = new LibraryBooksService(prisma);

    const available = await service.findAllBooks(TENANT, ACTOR, {
      available: true,
    });
    expect(available).toEqual([
      expect.objectContaining({
        id: 'book-1',
        copies_total: 2,
        copies_available: 1,
      }),
    ]);
    expect(available[0]).not.toHaveProperty('available_copies');
    expect(available[0]).not.toHaveProperty('total_copies');

    const unavailable = await service.findAllBooks(TENANT, ACTOR, {
      available: false,
    });
    expect(unavailable.map((b) => b.id)).toEqual(['book-2', 'book-3']);
    for (const [arg] of findMany.mock.calls) {
      expect(JSON.stringify(arg.where)).not.toMatch(/available_copies/);
      expect(arg.where).toMatchObject({ tenant_id: TENANT });
    }
  });

  it('FR-008 creating a book writes no copy counter even when one is supplied', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'book-new' });
    const prisma = Object.assign(prismaWith(jest.fn()), {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'librarian', organization_id: SCHOOL }]),
      },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }),
      },
      library_books: { create },
    });
    await new LibraryBooksService(prisma).createBook(
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        title: 'Atlas',
        category: 'reference',
        total_copies: 20,
        available_copies: 20,
      },
      ACTOR,
    );
    const data = create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('total_copies');
    expect(data).not.toHaveProperty('available_copies');
  });
});
