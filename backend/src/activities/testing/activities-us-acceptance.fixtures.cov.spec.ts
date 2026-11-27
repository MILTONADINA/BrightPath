import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  domainCodeOf,
  inMemoryActivityStore,
  seededStore,
} from './activities-us-acceptance.fixtures';

type Db = Record<
  string,
  Record<string, (...a: unknown[]) => Promise<unknown>>
> & {
  $transaction: (fn: (tx: Db) => Promise<unknown>) => Promise<unknown>;
};

const db = (store: { prisma: unknown }) => store.prisma as Db;

describe('in-memory activity store filters and projections', () => {
  const store = inMemoryActivityStore({
    activity_recognitions: [
      {
        id: 'a',
        tenant_id: 't',
        state: 'PUBLISHED',
        at: new Date('2026-01-01'),
        n: 1,
      },
      {
        id: 'b',
        tenant_id: 't',
        state: 'WITHDRAWN',
        at: new Date('2026-01-02'),
        n: 2,
      },
      {
        id: 'c',
        tenant_id: 't',
        state: 'PUBLISHED',
        at: new Date('2026-01-03'),
        n: 3,
      },
    ],
  });

  it('supports not, in, Date equality, ordering, take and select', async () => {
    const p = db(store).activity_recognitions;
    expect(
      await p.findMany({
        where: { state: { not: 'WITHDRAWN' } },
        orderBy: { n: 'desc' },
      }),
    ).toHaveLength(2);
    expect(
      await p.findMany({
        where: { id: { in: ['a', 'b'] } },
        orderBy: { n: 'desc' },
        take: 1,
        select: { id: true, n: false },
      }),
    ).toEqual([{ id: 'b' }]);
    expect(
      await p.findFirst({ where: { at: new Date('2026-01-03') } }),
    ).toMatchObject({ id: 'c' });
    expect(await p.findFirst({ where: { id: 'zzz' } })).toBeNull();
    expect(await p.count({ where: { state: 'PUBLISHED' } })).toBe(2);
    expect(await p.count()).toBe(3);
    expect(() => p.findFirst({ where: { n: { gt: 1 } } })).toThrow(
      'unsupported filter on n',
    );
  });

  it('forbids the writes BP-ACTIVITY services never use and hides non-model properties', async () => {
    const p = db(store).activity_recognitions;
    await expect(p.update()).rejects.toThrow('update not used');
    await expect(p.upsert()).rejects.toThrow('upsert not used');
    await expect(p.delete()).rejects.toThrow('delete is forbidden');
    await expect(p.deleteMany()).rejects.toThrow('deleteMany is forbidden');
    expect(
      (store.prisma as Record<string, unknown>).constructor,
    ).toBeUndefined();
    expect((store.prisma as Record<string, unknown>).Capital).toBeUndefined();
    expect(
      (store.prisma as unknown as Record<symbol, unknown>)[Symbol.iterator],
    ).toBeUndefined();
  });
});

describe('in-memory activity store uniqueness and rollback', () => {
  it('rejects a duplicate intent with a P2002 and ignores null key parts', async () => {
    const store = inMemoryActivityStore();
    const p = db(store).activity_recognitions;
    await p.create({
      data: { tenant_id: 't', intent_id: 'i1', withdraw_intent_id: null },
    });
    await expect(
      p.create({ data: { tenant_id: 't', intent_id: 'i1' } }),
    ).rejects.toMatchObject({ code: 'P2002' });
    await expect(
      p.create({
        data: { tenant_id: 't', intent_id: 'i2', withdraw_intent_id: null },
      }),
    ).resolves.toBeDefined();
    expect(store.rows('activity_recognitions')).toHaveLength(2);
  });

  it('updateMany counts hits, logs the write and refuses a uniqueness-breaking update', async () => {
    const store = inMemoryActivityStore({
      activity_recognitions: [
        { id: 'a', tenant_id: 't', intent_id: 'i1', state: 'PUBLISHED' },
        { id: 'b', tenant_id: 't', intent_id: 'i2', state: 'PUBLISHED' },
      ],
    });
    const p = db(store).activity_recognitions;
    await expect(
      p.updateMany({ where: { id: 'a' }, data: { state: 'WITHDRAWN' } }),
    ).resolves.toEqual({ count: 1 });
    await expect(
      p.updateMany({ where: { id: 'none' }, data: { state: 'X' } }),
    ).resolves.toEqual({ count: 0 });
    expect(store.writtenModels()).toEqual(['activity_recognitions']);
    await expect(
      p.updateMany({ where: { id: 'b' }, data: { intent_id: 'i1' } }),
    ).rejects.toMatchObject({ code: 'P2002' });
    expect(
      store.rows('activity_recognitions').find((r) => r.id === 'b'),
    ).toMatchObject({ intent_id: 'i2' });
    expect(store.snapshot('activity_recognitions')).toHaveLength(2);
    expect([...store.accessed]).toContain('activity_recognitions');
  });

  it('rolls back every write of a failed transaction and keeps a committed one', async () => {
    const store = inMemoryActivityStore({
      activity_recognitions: [
        { id: 'a', tenant_id: 't', intent_id: 'i1', state: 'PUBLISHED' },
      ],
    });
    const client = db(store);
    await expect(
      client.$transaction(async (tx) => {
        await tx.activity_recognitions.create({
          data: { tenant_id: 't', intent_id: 'i9' },
        });
        await tx.activity_recognitions.updateMany({
          where: { id: 'a' },
          data: { state: 'WITHDRAWN' },
        });
        throw new Error('abort');
      }),
    ).rejects.toThrow('abort');
    expect(store.rows('activity_recognitions')).toEqual([
      expect.objectContaining({ id: 'a', state: 'PUBLISHED' }),
    ]);
    expect(store.writes).toHaveLength(0);
    await client.$transaction(async (tx) => {
      await tx.activity_recognitions.create({
        data: { tenant_id: 't', intent_id: 'i10' },
      });
    });
    expect(store.rows('activity_recognitions')).toHaveLength(2);
    expect(store.writes).toHaveLength(1);
  });

  it('seededStore holds the seeded activity', () => {
    expect(seededStore().rows('extra_curricular_activities')).toHaveLength(1);
  });
});

describe('domainCodeOf', () => {
  it('returns the code of a DomainException, rethrows others, fails on success', async () => {
    await expect(
      domainCodeOf(
        Promise.reject(new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'x')),
      ),
    ).resolves.toBe(ErrorCode.RESOURCE_NOT_FOUND);
    await expect(
      domainCodeOf(Promise.reject(new Error('plain'))),
    ).rejects.toThrow('plain');
    await expect(domainCodeOf(Promise.resolve(1))).rejects.toThrow(
      'expected a DomainException rejection',
    );
  });
});
