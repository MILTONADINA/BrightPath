import * as barrel from './index';
import { InMemoryTable, createInMemoryPrisma, matchesWhere } from './in-memory-store';

describe('adverse in-memory store coverage gaps', () => {
  it('re-exports the fixture harness', () => {
    expect(barrel.InMemoryTable).toBe(InMemoryTable);
    expect(barrel.createInMemoryPrisma).toBe(createInMemoryPrisma);
  });

  it('compares dates by value and treats undefined as null', () => {
    expect(matchesWhere({ at: new Date(5) }, { at: new Date(5) })).toBe(true);
    expect(matchesWhere({ at: new Date(5) }, { at: new Date(6) })).toBe(false);
    expect(matchesWhere({}, { x: null })).toBe(true);
    expect(matchesWhere({ x: null }, { x: undefined })).toBe(true);
    expect(matchesWhere({ x: 1 }, { x: null })).toBe(false);
  });

  it('applies in, range, not, OR and AND operators', () => {
    const row = { n: 5, s: 'a', z: null };
    expect(matchesWhere(row, { n: { in: [1, 2] } })).toBe(false);
    expect(matchesWhere(row, { n: { in: [5] } })).toBe(true);
    expect(matchesWhere(row, { n: { lt: 5 } })).toBe(false);
    expect(matchesWhere(row, { n: { lte: 5 } })).toBe(true);
    expect(matchesWhere(row, { n: { gt: 5 } })).toBe(false);
    expect(matchesWhere(row, { n: { gte: 6 } })).toBe(false);
    expect(matchesWhere(row, { n: { gte: 5, lte: 5 } })).toBe(true);
    expect(matchesWhere(row, { n: { not: 5 } })).toBe(false);
    expect(matchesWhere(row, { n: { not: 4 } })).toBe(true);
    expect(matchesWhere(row, { z: { not: 'x' } })).toBe(true);
    expect(matchesWhere(row, { z: { lt: 1 } })).toBe(false);
    expect(matchesWhere(row, { z: { in: [null] } })).toBe(true);
    expect(matchesWhere(row, { OR: [{ n: 1 }, { s: 'a' }] })).toBe(true);
    expect(matchesWhere(row, { AND: [{ n: 5 }, { s: 'b' }] })).toBe(false);
    expect(matchesWhere(row, { AND: [{ n: 5 }, { s: 'a' }], n: undefined })).toBe(true);
  });

  it('orders by several keys, counts, rejects duplicates and rolls back transactions', async () => {
    const table = new InMemoryTable([['k']]);
    const db = createInMemoryPrisma({ t: table });
    await db.t.create({ data: { k: 'a', g: 1 } });
    await db.t.create({ data: { k: 'b', g: 1 } });
    await db.t.create({ data: { k: 'c', g: 2 } });
    const ordered = await db.t.findMany({ orderBy: [{ g: 'desc' }, { k: 'asc' }] });
    expect(ordered.map((r) => r.k)).toEqual(['c', 'a', 'b']);
    expect((await db.t.findMany({ orderBy: { g: 'asc' }, take: 1 })).map((r) => r.k)).toEqual(['a']);
    expect(await db.t.count()).toBe(3);
    expect(await db.t.count({ where: { g: 1 } })).toBe(2);
    await expect(db.t.create({ data: { k: 'a', g: 9 } })).rejects.toMatchObject({ code: 'P2002' });
    await expect(
      db.$transaction(async (tx) => {
        await tx.t.create({ data: { k: 'z', g: 3 } });
        throw new Error('abort');
      }),
    ).rejects.toThrow('abort');
    expect(await db.t.count()).toBe(3);
  });
});

describe('adverse in-memory store undefined comparison', () => {
  it('treats an undefined member of an in-list as null', () => {
    expect(matchesWhere({ n: 5 }, { n: { in: [undefined] } })).toBe(false);
    expect(matchesWhere({ n: undefined }, { n: { in: [undefined] } })).toBe(true);
  });
});
