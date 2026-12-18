import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { AssetJourneyReportsService } from './asj-reports.service';
import { stockReportRows } from './asj-reports-stock-rows.helper';
import {
  OTHER_SCHOOL,
  SCHOOL,
  SCOPE,
  TENANT,
} from './asj-test-fixtures.spec-helper';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';

/**
 * Feature 58 FR-010 (and the FR-012 lot-expiry / unit-mixing items as far as
 * stock goes): the stock report is read from the Feature 59 ledger. An
 * in-memory ledger honours the where/groupBy/orderBy/take the report sends, so
 * a predicate the report forgets shows up as a foreign row in the output.
 */
const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const item = (n: number) =>
  `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, '0')}`;
const D = (s: string) => new Prisma.Decimal(s);
const day = (s: string) => new Date(`${s}T00:00:00.000Z`);
const AS_OF = '2026-06-15T10:00:00.000Z';
const PAST = new Date('2026-01-01T00:00:00Z');

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function cmp(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  const x = a instanceof Date ? a.getTime() : a;
  const y = b instanceof Date ? b.getTime() : b;
  return (x as number) < (y as number) ? -1 : 1;
}

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    const value = row[key];
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as Record<string, unknown>;
      if ('in' in c) return (c.in as unknown[]).includes(value);
      if ('gt' in c) return value !== null && cmp(value, c.gt) > 0;
      if ('lte' in c) return value !== null && cmp(value, c.lte) <= 0;
      throw new Error(`unsupported condition on ${key}`);
    }
    return value === cond;
  });
}

function table(rows: Row[]) {
  const findMany = jest.fn(
    async (args: { where?: Where; take?: number; select?: object }) => {
      const out = rows.filter((r) => matches(r, args.where));
      return out.slice(0, args.take ?? out.length);
    },
  );
  const groupBy = jest.fn(
    async (args: {
      by: string[];
      where?: Where;
      _sum?: object;
      orderBy?: object | object[];
      take?: number;
    }) => {
      const groups = new Map<string, Row>();
      for (const r of rows.filter((x) => matches(x, args.where))) {
        const key = JSON.stringify(args.by.map((k) => r[k] ?? null));
        const g = groups.get(key) ?? {
          ...Object.fromEntries(args.by.map((k) => [k, r[k] ?? null])),
          _sum: { quantity: D('0') },
        };
        const sum = g._sum as { quantity: Prisma.Decimal };
        sum.quantity = sum.quantity.plus(r.quantity as Prisma.Decimal);
        groups.set(key, g);
      }
      const out = [...groups.values()].sort((a, b) => {
        for (const k of args.by) {
          const c = cmp(a[k], b[k]);
          if (c !== 0) return c;
        }
        return 0;
      });
      return out.slice(0, args.take ?? out.length);
    },
  );
  return { findMany, groupBy };
}

function ledger(seed: {
  movements?: Row[];
  reservations?: Row[];
  variances?: Row[];
  corrections?: Row[];
}) {
  const scoped = (r: Row) => ({
    tenant_id: TENANT,
    organization_id: SCHOOL,
    ...r,
  });
  return {
    stock_movements: table(
      (seed.movements ?? []).map((m) =>
        scoped({ lot: null, expiry: null, occurred_at: PAST, ...m }),
      ),
    ),
    stock_reservations: table(
      (seed.reservations ?? []).map((r) =>
        scoped({ created_at: PAST, resolved_at: null, ...r }),
      ),
    ),
    stock_variances: table(
      (seed.variances ?? []).map((v) => scoped({ created_at: PAST, ...v })),
    ),
    stock_corrections: table(
      (seed.corrections ?? []).map((c) => scoped({ created_at: PAST, ...c })),
    ),
  };
}

const mv = (
  n: number,
  bucket: string,
  quantity: string,
  extra: Row = {},
): Row => ({
  item_id: item(n),
  bucket,
  quantity: D(quantity),
  unit: 'box',
  ...extra,
});

const run = (db: object, q: Record<string, unknown> = {}) =>
  new AssetJourneyReportsService(db as never).stock(SCOPE.actorId, {
    organizationId: SCHOOL,
    asOf: AS_OF,
    ...q,
  });

describe('BP-BLUEPRINT-0764-001 FR-010 stock lot and expiry report reads the ledger', () => {
  beforeEach(() =>
    (resolveJourneyScope as jest.Mock).mockReset().mockResolvedValue(SCOPE),
  );

  it('sums each bucket per lot and per item, with held reservations committed', async () => {
    const db = ledger({
      movements: [
        mv(1, 'ON_HAND', '10.5', { lot: 'L1', expiry: day('2027-01-01') }),
        mv(1, 'ON_HAND', '-2.25', { lot: 'L1', expiry: day('2027-01-01') }),
        mv(1, 'IN_TRANSIT', '4', { lot: 'L1', expiry: day('2027-01-01') }),
        mv(1, 'ON_HAND', '3', { lot: 'L2', expiry: day('2027-03-01') }),
        mv(1, 'QUARANTINED', '1.000001', {
          lot: 'L2',
          expiry: day('2027-03-01'),
        }),
        // Recorded after the report date: not in the as-of figures.
        mv(1, 'ON_HAND', '100', {
          lot: 'L1',
          expiry: day('2027-01-01'),
          occurred_at: new Date('2026-07-01T00:00:00Z'),
        }),
      ],
      reservations: [
        { item_id: item(1), unit: 'box', quantity: D('2'), state: 'HELD' },
        // Released after the report date: still held at asOf.
        {
          item_id: item(1),
          unit: 'box',
          quantity: D('0.5'),
          state: 'RELEASED',
          resolved_at: new Date('2026-07-01T00:00:00Z'),
        },
        // Released before the report date: not committed.
        {
          item_id: item(1),
          unit: 'box',
          quantity: D('7'),
          state: 'RELEASED',
          resolved_at: new Date('2026-02-01T00:00:00Z'),
        },
      ],
      variances: [
        {
          id: 'v1',
          item_id: item(1),
          unit: 'box',
          variance_quantity: D('-1.5'),
        },
        { id: 'v2', item_id: item(1), unit: 'box', variance_quantity: D('2') },
      ],
      corrections: [{ variance_id: 'v2' }],
    });
    const out = await run(db);
    expect(out.data).toEqual([
      {
        itemId: item(1),
        unit: 'box',
        onHand: '11.25',
        inTransit: '4',
        quarantined: '1.000001',
        committed: '2.5',
        available: '8.75',
        lots: [
          {
            lot: 'L1',
            expiry: '2027-01-01',
            expired: false,
            onHand: '8.25',
            inTransit: '4',
            quarantined: '0',
          },
          {
            lot: 'L2',
            expiry: '2027-03-01',
            expired: false,
            onHand: '3',
            inTransit: '0',
            quarantined: '1.000001',
          },
        ],
        openVariances: { count: 1, quantity: '-1.5' },
      },
    ]);
    expect(out.completeness.notCatalogued).toEqual(['expiry_classes']);
    expect(out.cohort).toEqual({ organizationId: SCHOOL, asOf: AS_OF });
  });

  it('marks a lot expired when its expiry date is before the report day', async () => {
    const db = ledger({
      movements: [
        mv(1, 'ON_HAND', '5', { lot: 'OLD', expiry: day('2026-06-14') }),
        mv(1, 'ON_HAND', '5', { lot: 'TODAY', expiry: day('2026-06-15') }),
        mv(1, 'ON_HAND', '5', { lot: 'NONE' }),
      ],
    });
    const lots = (await run(db)).data[0].lots;
    expect(lots.map((l) => [l.lot, l.expired])).toEqual([
      ['NONE', false],
      ['OLD', true],
      ['TODAY', false],
    ]);
  });

  it('never mixes units: one row per item and unit', async () => {
    const db = ledger({
      movements: [
        mv(1, 'ON_HAND', '3', { unit: 'box' }),
        mv(1, 'ON_HAND', '250', { unit: 'g' }),
      ],
      reservations: [
        { item_id: item(1), unit: 'g', quantity: D('50'), state: 'HELD' },
      ],
    });
    const rows = (await run(db)).data;
    expect(
      rows.map((r) => [r.unit, r.onHand, r.committed, r.available]),
    ).toEqual([
      ['box', '3', '0', '3'],
      ['g', '250', '50', '200'],
    ]);
  });

  it("excludes another school's and another tenant's ledger and predicates every read", async () => {
    const db = ledger({
      movements: [
        mv(1, 'ON_HAND', '1'),
        mv(1, 'ON_HAND', '1000', { organization_id: OTHER_SCHOOL }),
        mv(1, 'ON_HAND', '2000', { tenant_id: OTHER_TENANT }),
        mv(2, 'ON_HAND', '7', { organization_id: OTHER_SCHOOL }),
      ],
      reservations: [
        {
          item_id: item(1),
          unit: 'box',
          quantity: D('9'),
          state: 'HELD',
          organization_id: OTHER_SCHOOL,
        },
      ],
      variances: [
        {
          id: 'vx',
          item_id: item(1),
          unit: 'box',
          variance_quantity: D('4'),
          tenant_id: OTHER_TENANT,
        },
      ],
    });
    const out = await run(db);
    expect(out.data.map((r) => [r.itemId, r.onHand, r.committed])).toEqual([
      [item(1), '1', '0'],
    ]);
    expect(out.data[0].openVariances.count).toBe(0);
    const scoped = expect.objectContaining({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    for (const call of [
      ...db.stock_movements.groupBy.mock.calls,
      ...db.stock_reservations.groupBy.mock.calls,
      ...db.stock_variances.findMany.mock.calls,
    ]) {
      expect(call[0].where).toEqual(scoped);
    }
  });

  it('pages at most 100 items with a keyset cursor', async () => {
    const db = ledger({
      movements: Array.from({ length: 130 }, (_, n) => mv(n, 'ON_HAND', '1')),
    });
    const first = await run(db, { limit: 500 });
    expect(first.data).toHaveLength(100);
    expect(first.meta).toEqual({
      limit: 100,
      hasMore: true,
      nextCursor: item(99),
    });
    expect(db.stock_movements.groupBy.mock.calls[0][0].take).toBe(101);
    const second = await run(db, { limit: 100, cursor: first.meta.nextCursor });
    expect(second.data.map((r) => r.itemId)).toEqual(
      Array.from({ length: 30 }, (_, n) => item(100 + n)),
    );
    expect(second.meta.hasMore).toBe(false);
    expect(second.meta.nextCursor).toBeNull();
  });

  it('says when a per-page bound is reached instead of hiding rows', async () => {
    const db = ledger({
      movements: Array.from({ length: 60 }, (_, n) =>
        mv(1, 'ON_HAND', '1', { lot: `L${String(n).padStart(2, '0')}` }),
      ),
      variances: Array.from({ length: 25 }, (_, n) => ({
        id: `v${n}`,
        item_id: item(1),
        unit: 'box',
        variance_quantity: D('1'),
      })),
    });
    const out = await run(db);
    expect(out.completeness.lotGroupsTruncated).toBe(true);
    expect(out.completeness.variancesTruncated).toBe(true);
    expect(out.data[0].lots).toHaveLength(50);
    const none = await run(ledger({ movements: [mv(1, 'ON_HAND', '1')] }));
    expect(none.completeness.lotGroupsTruncated).toBe(false);
    expect(none.completeness.variancesTruncated).toBe(false);
  });

  it('row assembly ignores an unknown bucket, treats a null sum as zero and orders units', () => {
    const g = (bucket: string, quantity: string | null, unit = 'box') => ({
      item_id: item(1),
      unit,
      lot: null,
      expiry: null,
      bucket,
      expired: false,
      _sum: { quantity: quantity === null ? null : D(quantity) },
    });
    const rows = stockReportRows(
      [item(1)],
      [g('ON_HAND', '2', 'kg'), g('SCRAPPED', '9'), g('ON_HAND', null)],
      [{ item_id: item(2), unit: 'box', quantity: D('1') }],
      [],
    );
    expect(rows.map((r) => [r.itemId, r.unit, r.onHand, r.committed])).toEqual([
      [item(1), 'box', '0', '0'],
      [item(1), 'kg', '2', '0'],
      [item(2), 'box', '0', '1'],
    ]);
  });

  it('identity fields deny before any ledger read', async () => {
    const db = ledger({ movements: [mv(1, 'ON_HAND', '1')] });
    await expect(run(db, { fields: ['holderName'] })).rejects.toMatchObject({
      code: ErrorCode.ASSET_REPORT_IDENTITY_FIELD_DENIED,
    });
    expect(db.stock_movements.groupBy).not.toHaveBeenCalled();
    expect(resolveJourneyScope).not.toHaveBeenCalled();
  });
});
