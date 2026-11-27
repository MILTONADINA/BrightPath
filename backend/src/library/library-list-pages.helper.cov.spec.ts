import {
  libraryPageCursor,
  libraryPageLimit,
  listLibraryCopiesPage,
  listLibraryLicencesPage,
  listLibraryTitlesPage,
} from './library-list-pages.helper';

jest.mock('./library-title-availability.helper', () => ({
  withDerivedAvailability: jest.fn(
    async (_p: unknown, _t: unknown, rows: unknown[]) =>
      rows.map((row) => ({ ...(row as object), available: 1 })),
  ),
}));

const scope = { tenantWide: false, organizationIds: ['school-1'] };

function prismaFor(model: string) {
  const findMany = jest
    .fn()
    .mockResolvedValue([
      { id: 'row-1', created_at: new Date('2026-01-02T00:00:00Z') },
    ]);
  const count = jest.fn().mockResolvedValue(1);
  const groupBy = jest
    .fn()
    .mockResolvedValue([{ licence_id: 'row-1', _count: { _all: 3 } }]);
  return {
    prisma: {
      [model]: { findMany, count },
      library_licence_seats: { groupBy },
    } as never,
    findMany,
    count,
    groupBy,
  };
}

describe('library list pages', () => {
  it('clamps the page size and decodes an absent cursor', () => {
    expect(libraryPageLimit({} as never)).toBe(25);
    expect(libraryPageLimit({ limit: 0 } as never)).toBe(1);
    expect(libraryPageLimit({ limit: 500 } as never)).toBe(100);
    expect(libraryPageCursor({} as never)).toEqual({});
  });

  it('lists titles inside the actor scope and derives availability', async () => {
    const { prisma, findMany } = prismaFor('library_titles');
    const page = await listLibraryTitlesPage(
      prisma,
      'tenant-1',
      scope as never,
      { limit: 10 } as never,
    );
    expect(page.data[0]).toMatchObject({ id: 'row-1', available: 1 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 'tenant-1' }),
        take: 11,
      }),
    );
  });

  it('filters copies by title and identifier', async () => {
    const { prisma, findMany } = prismaFor('library_copies');
    const page = await listLibraryCopiesPage(
      prisma,
      'tenant-1',
      scope as never,
      {
        limit: 5,
        title_id: 'title-1',
        copy_identifier: 'COPY-1',
      } as never,
    );
    expect(page.meta.total).toBe(1);
    expect(findMany.mock.calls[0][0].where).toMatchObject({
      title_id: 'title-1',
      copy_identifier: 'COPY-1',
      tenant_id: 'tenant-1',
    });
  });

  it('counts active seats and returns none for an empty licence page', async () => {
    const empty = prismaFor('library_licences');
    empty.findMany.mockResolvedValue([]);
    empty.count.mockResolvedValue(0);
    const blank = await listLibraryLicencesPage(
      empty.prisma,
      'tenant-1',
      scope as never,
      {} as never,
    );
    expect(blank.data).toEqual([]);
    expect(empty.groupBy).not.toHaveBeenCalled();

    const filled = prismaFor('library_licences');
    const page = await listLibraryLicencesPage(
      filled.prisma,
      'tenant-1',
      scope as never,
      { limit: 10 } as never,
    );
    expect(page.data[0]).toMatchObject({ id: 'row-1', active_seats: 3 });
    const missing = prismaFor('library_licences');
    missing.groupBy.mockResolvedValue([]);
    const zero = await listLibraryLicencesPage(
      missing.prisma,
      'tenant-1',
      scope as never,
      { limit: 10 } as never,
    );
    expect(zero.data[0]).toMatchObject({ active_seats: 0 });
  });
});
