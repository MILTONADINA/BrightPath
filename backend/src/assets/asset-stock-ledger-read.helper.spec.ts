import { Prisma } from '@prisma/client';
import { readStockRecords } from './asset-stock-ledger-read.helper';
import {
  decodeCursor,
  encodeCursor,
  keysetAfterTime,
  leafCovers,
  pageSize,
} from './asset-stock-model.helper';

/**
 * US-59.4 read-only stock records: each kind is keyset-paged, predicated on
 * tenant + the item's school leaf + item id, and a wrong-school item is 404.
 */
const ctx = { tenantId: 't1', leafIds: ['o1'] };
const ITEM = {
  id: 'i1',
  organization_id: 'o1',
  unit: 'box',
  asset_class_code: 'ORDINARY_FURNITURE',
};
const at = (n: number) => new Date(Date.UTC(2026, 0, n));
const D = (v: string) => new Prisma.Decimal(v);

function makeTx(item: unknown = ITEM) {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue(item ? [item] : []),
    stock_movements: { findMany: jest.fn() },
    stock_reservations: { findMany: jest.fn() },
    stock_counts: { findMany: jest.fn() },
    stock_variances: { findMany: jest.fn() },
    stock_corrections: { findMany: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { tx, prisma: prisma as never };
}
const scope = { tenant_id: 't1', organization_id: 'o1', item_id: 'i1' };

describe('readStockRecords', () => {
  it('movements: signed decimals, keyset cursor when more rows exist', async () => {
    const { tx, prisma } = makeTx();
    const row = (id: string, d: number) => ({
      id,
      movement_type: 'RECEIPT',
      bucket: 'ON_HAND',
      quantity: D('-2.50'),
      unit: 'box',
      lot: null,
      serial: null,
      expiry: at(d),
      source_ref: null,
      destination_ref: 'x',
      approved_by: 'a',
      reason: 'r',
      occurred_at: at(d),
    });
    tx.stock_movements.findMany.mockResolvedValue([row('m1', 1), row('m2', 2)]);
    const page = await readStockRecords(prisma, ctx, 'i1', 'movements', {
      limit: 1,
    } as never);
    expect(tx.stock_movements.findMany.mock.calls[0][0]).toMatchObject({
      where: scope,
      take: 2,
    });
    expect(page.items).toEqual([
      expect.objectContaining({
        id: 'm1',
        quantity: '-2.5',
        expiry: '2026-01-01',
      }),
    ]);
    expect(decodeCursor(page.next_cursor!)).toEqual({
      t: at(1).toISOString(),
      id: 'm1',
    });
    expect(page).toMatchObject({ item_id: 'i1', unit: 'box' });
  });

  it('reservations: resolved and open rows, cursor applied', async () => {
    const { tx, prisma } = makeTx();
    tx.stock_reservations.findMany.mockResolvedValue([
      {
        id: 'r1',
        quantity: D('3'),
        unit: 'box',
        state: 'HELD',
        state_version: 1,
        reason: null,
        created_at: at(1),
        resolved_at: null,
      },
      {
        id: 'r2',
        quantity: D('1'),
        unit: 'box',
        state: 'RELEASED',
        state_version: 2,
        reason: 'x',
        created_at: at(2),
        resolved_at: at(3),
      },
    ]);
    const cursor = encodeCursor({ t: at(0).toISOString(), id: 'r0' });
    const page = await readStockRecords(prisma, ctx, 'i1', 'reservations', {
      cursor,
      limit: 1,
    } as never);
    expect(
      tx.stock_reservations.findMany.mock.calls[0][0].where.OR,
    ).toHaveLength(2);
    expect(decodeCursor(page.next_cursor!)).toEqual({
      t: at(1).toISOString(),
      id: 'r1',
    });
    expect(page.items.map((r: any) => r.resolved_at)).toEqual([null]);
    tx.stock_reservations.findMany.mockResolvedValueOnce([
      {
        id: 'r2',
        quantity: D('1'),
        unit: 'box',
        state: 'RELEASED',
        state_version: 2,
        reason: 'x',
        created_at: at(2),
        resolved_at: at(3),
      },
    ]);
    const last = await readStockRecords(
      prisma,
      ctx,
      'i1',
      'reservations',
      {} as never,
    );
    expect(last.next_cursor).toBeNull();
    expect(last.items[0].resolved_at).toBe(at(3).toISOString());
  });

  it('counts: maps counted and expected quantities', async () => {
    const { tx, prisma } = makeTx();
    tx.stock_counts.findMany.mockResolvedValue([
      {
        id: 'c1',
        counted_quantity: D('9'),
        expected_on_hand: D('10'),
        unit: 'box',
        counted_by: 'u',
        counted_at: at(4),
      },
      {
        id: 'c2',
        counted_quantity: D('1'),
        expected_on_hand: D('1'),
        unit: 'box',
        counted_by: 'u',
        counted_at: at(5),
      },
    ]);
    const page = await readStockRecords(prisma, ctx, 'i1', 'counts', {
      limit: 1,
    } as never);
    expect(tx.stock_counts.findMany.mock.calls[0][0].take).toBe(2);
    expect(page.next_cursor).not.toBeNull();
    expect(page.items[0]).toMatchObject({
      counted_quantity: '9',
      expected_on_hand: '10',
    });
  });

  it('variances: marks corrected ones, scoped correction lookup', async () => {
    const { tx, prisma } = makeTx();
    tx.stock_variances.findMany.mockResolvedValue([
      {
        id: 'v1',
        count_id: 'c1',
        variance_quantity: D('-1'),
        unit: 'box',
        created_at: at(5),
      },
      {
        id: 'v2',
        count_id: 'c2',
        variance_quantity: null,
        unit: 'box',
        created_at: at(6),
      },
    ]);
    tx.stock_corrections.findMany.mockResolvedValue([{ variance_id: 'v1' }]);
    const page = await readStockRecords(prisma, ctx, 'i1', 'variances', {
      limit: 2,
    } as never);
    expect(page.next_cursor).toBeNull();
    expect(tx.stock_corrections.findMany.mock.calls[0][0].where).toEqual({
      ...scope,
      variance_id: { in: ['v1', 'v2'] },
    });
    expect(
      page.items.map((v: any) => [v.corrected, v.variance_quantity]),
    ).toEqual([
      [true, '-1'],
      [false, '0'],
    ]);
  });

  it('variances: cursor issued when more rows remain', async () => {
    const { tx, prisma } = makeTx();
    const v = (id: string, d: number) => ({
      id,
      count_id: 'c',
      variance_quantity: D('1'),
      unit: 'box',
      created_at: at(d),
    });
    tx.stock_variances.findMany.mockResolvedValue([v('v1', 1), v('v2', 2)]);
    tx.stock_corrections.findMany.mockResolvedValue([]);
    const page = await readStockRecords(prisma, ctx, 'i1', 'variances', {
      limit: 1,
    } as never);
    expect(decodeCursor(page.next_cursor!)).toEqual({
      t: at(1).toISOString(),
      id: 'v1',
    });
    expect(tx.stock_corrections.findMany.mock.calls[0][0].take).toBe(1);
  });

  it('variances: empty page skips the correction lookup', async () => {
    const { tx, prisma } = makeTx();
    tx.stock_variances.findMany.mockResolvedValue([]);
    const page = await readStockRecords(prisma, ctx, 'i1', 'variances', {
      limit: 2,
    } as never);
    expect(page.next_cursor).toBeNull();
    expect(tx.stock_corrections.findMany).not.toHaveBeenCalled();
    expect(page.items).toEqual([]);
  });

  it('wrong-school or unknown item is STOCK.ITEM.NOT_FOUND, never a read', async () => {
    const { tx, prisma } = makeTx(null);
    await expect(
      readStockRecords(prisma, ctx, 'i1', 'movements', {} as never),
    ).rejects.toMatchObject({
      code: 'STOCK.ITEM.NOT_FOUND',
    });
    expect(tx.stock_movements.findMany).not.toHaveBeenCalled();
    const values = (tx.$queryRaw.mock.calls[0][0] as Prisma.Sql).values;
    expect(values).toEqual(['i1', 't1', 'o1']);
  });

  it('legacy school-less item is not found; disabled class is refused', async () => {
    await expect(
      readStockRecords(
        makeTx({ ...ITEM, organization_id: null }).prisma,
        ctx,
        'i1',
        'counts',
        {} as never,
      ),
    ).rejects.toMatchObject({ code: 'STOCK.ITEM.NOT_FOUND' });
    await expect(
      readStockRecords(
        makeTx({ ...ITEM, asset_class_code: 'MEDICAL' }).prisma,
        ctx,
        'i1',
        'counts',
        {} as never,
      ),
    ).rejects.toThrow('not enabled');
  });

  it('a null unit reads as empty string', async () => {
    const { tx, prisma } = makeTx({ ...ITEM, unit: null });
    tx.stock_counts.findMany.mockResolvedValue([]);
    await expect(
      readStockRecords(prisma, ctx, 'i1', 'counts', {} as never),
    ).resolves.toMatchObject({ unit: '' });
  });
});

describe('asset stock model paging helpers', () => {
  it('pageSize defaults, clamps and rejects junk', () => {
    expect(pageSize()).toBe(25);
    expect(pageSize(0)).toBe(25);
    expect(pageSize(2.5)).toBe(25);
    expect(pageSize(500)).toBe(100);
    expect(pageSize(7)).toBe(7);
  });
  it('leafCovers only granted schools', () => {
    expect(leafCovers(ctx, 'o1')).toBe(true);
    expect(leafCovers(ctx, 'o2')).toBe(false);
  });
  it('decodeCursor refuses malformed or non-object cursors', () => {
    expect(decodeCursor(undefined)).toBeNull();
    expect(() => decodeCursor('%%%')).toThrow();
    expect(() =>
      decodeCursor(Buffer.from('3').toString('base64url')),
    ).toThrow();
  });
  it('keysetAfterTime refuses a cursor with a bad time or id', () => {
    expect(keysetAfterTime('t', undefined)).toEqual({});
    expect(() =>
      keysetAfterTime('t', encodeCursor({ t: 'nope', id: 'x' })),
    ).toThrow();
    expect(() =>
      keysetAfterTime('t', encodeCursor({ t: at(1).toISOString(), id: 3 })),
    ).toThrow();
  });
});
