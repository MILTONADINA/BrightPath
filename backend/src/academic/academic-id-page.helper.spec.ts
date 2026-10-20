import {
  ACADEMIC_PAGE_MAX,
  emptyAcademicPage,
  findAcademicIdPage,
} from './academic-id-page.helper';

type Row = { id: string };

/** In-memory id-ordered store honouring `id: { gt }` and `take`. */
function fakeStore(size: number) {
  const all: Row[] = Array.from({ length: size }, (_, i) => ({
    id: `r${String(i + 1).padStart(3, '0')}`,
  }));
  const find = jest.fn(
    async (args: {
      where: { id?: { gt: string } };
      orderBy: { id: 'asc' };
      take: number;
    }) => {
      const gt = args.where.id?.gt;
      return all.filter((r) => !gt || r.id > gt).slice(0, args.take);
    },
  );
  const count = jest.fn(async () => all.length);
  return { all, find, count };
}

describe('findAcademicIdPage', () => {
  it('walks 250 rows in duplicate-free pages of at most 100', async () => {
    const store = fakeStore(250);
    const seen: string[] = [];
    let after: string | undefined;
    let pages = 0;
    do {
      const page = await findAcademicIdPage({
        where: { tenant_id: 't' },
        query: { limit: 100, after },
        find: store.find,
        count: store.count,
      });
      expect(page.data.length).toBeLessThanOrEqual(ACADEMIC_PAGE_MAX);
      seen.push(...page.data.map((r) => r.id));
      after = page.meta.nextCursor ?? undefined;
      pages += 1;
      expect(page.meta.total).toBe(250);
    } while (after);
    expect(pages).toBe(3);
    expect(seen).toEqual(store.all.map((r) => r.id));
  });

  it('requests limit + 1 rows so hasMore is exact, defaulting to 25', async () => {
    const store = fakeStore(40);
    const page = await findAcademicIdPage({
      where: {},
      find: store.find,
      count: store.count,
    });
    expect(store.find.mock.calls[0][0].take).toBe(26);
    expect(page.data).toHaveLength(25);
    expect(page.meta).toEqual({
      total: 40,
      limit: 25,
      hasMore: true,
      nextCursor: 'r025',
    });
  });

  it('clamps an oversized or non-positive limit into 1..100', async () => {
    const store = fakeStore(300);
    const big = await findAcademicIdPage({
      where: {},
      query: { limit: 100000 },
      find: store.find,
      count: store.count,
    });
    expect(big.data).toHaveLength(100);
    expect(big.meta.limit).toBe(100);
    const small = await findAcademicIdPage({
      where: {},
      query: { limit: 0 },
      find: store.find,
      count: store.count,
    });
    expect(small.data).toHaveLength(1);
  });

  it('counts the whole scoped set, ignoring the cursor', async () => {
    const store = fakeStore(10);
    await findAcademicIdPage({
      where: { tenant_id: 't' },
      query: { limit: 3, after: 'r005' },
      find: store.find,
      count: store.count,
    });
    expect(store.count).toHaveBeenCalledWith({ tenant_id: 't' });
    expect(store.find.mock.calls[0][0].where).toEqual({
      tenant_id: 't',
      id: { gt: 'r005' },
    });
  });

  it('emptyAcademicPage is a bounded empty envelope', () => {
    expect(emptyAcademicPage({ limit: 7 }).meta.limit).toBe(7);
    expect(emptyAcademicPage({ limit: 7000 }).meta.limit).toBe(100);
    expect(emptyAcademicPage().data).toEqual([]);
  });
});
