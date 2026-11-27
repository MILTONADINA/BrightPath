import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { Prisma } from '@prisma/client';
import { listFeeItems } from './fee-policy/finance-fee-item-rules.helper';
import { FinanceFeeItemListQueryDto } from './fee-policy/finance-fee-item.dto';
import { listAdjustments } from './ledger/ledger-adjustment.helper';
import { listSettlementAllocations } from './ledger/ledger-allocation.helper';
import { FinanceLedgerAdjustmentListQueryDto } from './ledger/dto/ledger-credit.dto';
import { FinanceLedgerAllocationListQueryDto } from './ledger/dto/ledger-allocation.dto';
import { listBatchItems } from './obligations/finance-obligation-read.helper';
import { FinanceObligationItemListQueryDto } from './obligations/finance-obligation-batch.dto';

jest.mock('./ledger/ledger-headroom.helper', () => {
  const actual = jest.requireActual('./ledger/ledger-headroom.helper');
  return { ...actual, loadLedgerSettlement: jest.fn() };
});
import { loadLedgerSettlement } from './ledger/ledger-headroom.helper';

/**
 * PREFLIGHT G4.2 (API_DESIGN_SPEC §1 LIVE_KEYSET, API-PAGE-AC-001) for the V1
 * finance-collection lists: BP-FEE-ITEM-001 (GET /finance/fee-items),
 * BP-PAYMENT-REVERSAL-001 (GET /finance/reversals), BP-PAYMENT-ALLOCATE-001
 * (GET /finance/settlements/:id/allocations) and BP-INVOICE-ISSUE-001
 * (GET /finance/obligation-batches/:id/items).
 *
 * The fake table below evaluates the exact Prisma where/orderBy/take each
 * helper sends, so traversal, concurrency and scope are proven against the
 * predicates the code actually builds, not against a mocked return value.
 */

type Row = Record<string, unknown>;
type Cond = unknown;

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function matches(row: Row, where: Record<string, Cond>): boolean {
  return Object.entries(where).every(([key, cond]) => {
    const value = row[key];
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as { in?: unknown[]; gt?: string | number };
      if (c.in !== undefined && !c.in.includes(value)) return false;
      if (c.gt !== undefined && !((value as string | number) > c.gt)) {
        return false;
      }
      return true;
    }
    return value === cond;
  });
}

function table(rows: Row[]) {
  const findMany = jest.fn(
    async (args: {
      where: Record<string, Cond>;
      orderBy: Record<string, 'asc'>;
      take: number;
    }) => {
      const [key] = Object.keys(args.orderBy);
      return rows
        .filter((r) => matches(r, args.where))
        .sort((a, b) =>
          (a[key] as string | number) < (b[key] as string | number) ? -1 : 1,
        )
        .slice(0, args.take);
    },
  );
  return { rows, findMany };
}

/** Walk every page; `between` mutates the table after each page. */
async function walk<T>(
  page: (cursor: T | undefined) => Promise<{
    data: Array<{ id: string }>;
    next_cursor: T | null;
    complete: boolean;
  }>,
  between: (pageIndex: number) => void = () => undefined,
) {
  const ids: string[] = [];
  let cursor: T | undefined;
  let pages = 0;
  for (;;) {
    const out = await page(cursor);
    pages += 1;
    ids.push(...out.data.map((d) => d.id));
    expect(out.complete).toBe(out.next_cursor === null);
    if (out.next_cursor === null) break;
    between(pages);
    cursor = out.next_cursor;
    if (pages > 50) throw new Error('non-terminating traversal');
  }
  return { ids, pages };
}

const invalid = <T extends object>(cls: new () => T, plain: object) =>
  validateSync(plainToInstance(cls, plain) as object).length > 0;

// Identical non-key fields everywhere: every business value is tied, so only
// the unique key can order the traversal.
const feeRow = (n: number, tenant = 't1', school = 's1'): Row => ({
  id: uuid(n),
  tenant_id: tenant,
  organization_id: school,
  item_key: 'tuition',
  version: 1,
  status: 'published',
  supersedes_id: null,
  academic_year_id: 'ay1',
  term_id: null,
  cohort_grade_level_id: 'g1',
  name: 'Tuition',
  category: 'tuition',
  amount: new Prisma.Decimal('100'),
  currency: 'KES',
  due_rule: 'days_after_issue',
  due_offset: 14,
});
const adjRow = (
  n: number,
  tenant = 't1',
  school = 's1',
  kind = 'reversal',
): Row => ({
  id: uuid(n),
  tenant_id: tenant,
  organization_id: school,
  kind,
  origin: 'manual',
  obligation_id: null,
  settlement_id: null,
  amount: '5',
  currency: 'KES',
  status: 'requested',
  correction_of: null,
  version: 1,
});
const allocRow = (
  n: number,
  settlement = 'set-1',
  tenant = 't1',
  school = 's1',
): Row => ({
  id: uuid(n),
  tenant_id: tenant,
  organization_id: school,
  settlement_id: settlement,
  obligation_id: 'ob-1',
  kind: 'allocate',
  amount: '1',
  currency: 'KES',
  intent_id: 'i',
  cause_adjustment_id: null,
  created_at: new Date(0),
});
const itemRow = (
  seq: number,
  batch = 'b1',
  tenant = 't1',
  school = 's1',
): Row => ({
  id: `item-${String(seq).padStart(4, '0')}`,
  sequence: seq,
  tenant_id: tenant,
  organization_id: school,
  batch_id: batch,
  item_intent_id: 'i',
  student_id: `st-${seq}`,
  outcome: 'issued',
  refusal_reason: null,
  invoice_id: null,
  amount: null,
  currency: null,
});

const scope = { tenantWide: false, organizationIds: ['s1'] };
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);

describe('G4.2 V1 finance lists: page size is capped at 100', () => {
  it.each([
    ['fee items', FinanceFeeItemListQueryDto],
    ['reversals', FinanceLedgerAdjustmentListQueryDto],
    ['allocations', FinanceLedgerAllocationListQueryDto],
    ['batch items', FinanceObligationItemListQueryDto],
  ] as const)('%s DTO rejects limit 101 and 0, accepts 100', (_n, cls) => {
    expect(invalid(cls, { limit: '101' })).toBe(true);
    expect(invalid(cls, { limit: '0' })).toBe(true);
    expect(invalid(cls, { limit: '100' })).toBe(false);
  });

  it('every helper clamps an unvalidated oversize limit to take 101', async () => {
    const fee = table([]);
    await listFeeItems({ finance_fee_items: fee } as never, 't1', scope, {
      limit: 5000,
    } as never);
    const adj = table([]);
    await listAdjustments(
      { ledger_adjustments: adj } as never,
      't1',
      scope,
      'reversal',
      { limit: 5000 } as never,
    );
    const item = table([]);
    await listBatchItems(
      { finance_obligation_batch_items: item } as never,
      't1',
      { id: 'b1', organization_id: 's1' },
      { limit: 5000 } as never,
    );
    for (const t of [fee, adj, item]) {
      expect(t.findMany.mock.calls[0][0].take).toBe(101);
    }
  });
});

describe('G4.2 V1 finance lists: tampered cursors are rejected before the query', () => {
  it.each([
    ['fee items', FinanceFeeItemListQueryDto],
    ['reversals', FinanceLedgerAdjustmentListQueryDto],
    ['allocations', FinanceLedgerAllocationListQueryDto],
  ] as const)(
    '%s DTO rejects malformed, oversized and injected cursors',
    (_n, cls) => {
      expect(invalid(cls, { cursor: 'not-a-cursor' })).toBe(true);
      expect(invalid(cls, { cursor: `${uuid(1)}x` })).toBe(true);
      expect(invalid(cls, { cursor: 'a'.repeat(4096) })).toBe(true);
      expect(invalid(cls, { cursor: { gt: '' } })).toBe(true);
      expect(invalid(cls, { cursor: uuid(1) })).toBe(false);
    },
  );

  it('batch items DTO rejects negative, fractional, non-numeric and int4-overflow cursors', () => {
    const cls = FinanceObligationItemListQueryDto;
    expect(invalid(cls, { cursor: '-1' })).toBe(true);
    expect(invalid(cls, { cursor: '1.5' })).toBe(true);
    expect(invalid(cls, { cursor: 'abc' })).toBe(true);
    expect(invalid(cls, { cursor: '2147483648' })).toBe(true);
    expect(invalid(cls, { cursor: '7' })).toBe(false);
  });
});

describe('G4.2 V1 finance lists: tied traversal over more than two pages', () => {
  it('fee items: 7 tied rows at limit 2 are returned once each, in key order, over 4 pages', async () => {
    const t = table(range(1, 7).map((n) => feeRow(n)));
    const { ids, pages } = await walk<string>((cursor) =>
      listFeeItems({ finance_fee_items: t } as never, 't1', scope, {
        limit: 2,
        cursor,
      } as never),
    );
    expect(pages).toBe(4);
    expect(ids).toEqual(range(1, 7).map(uuid));
  });

  it('reversals: 5 tied rows at limit 2 over 3 pages, only kind=reversal', async () => {
    const t = table([
      ...range(1, 5).map((n) => adjRow(n)),
      adjRow(9, 't1', 's1', 'credit'),
    ]);
    const { ids, pages } = await walk<string>((cursor) =>
      listAdjustments(
        { ledger_adjustments: t } as never,
        't1',
        scope,
        'reversal',
        { limit: 2, cursor } as never,
      ),
    );
    expect(pages).toBe(3);
    expect(ids).toEqual(range(1, 5).map(uuid));
  });

  it('batch items: 5 items by unique sequence at limit 2 over 3 pages', async () => {
    const t = table(
      range(1, 5)
        .reverse()
        .map((s) => itemRow(s)),
    );
    const { ids, pages } = await walk<number>((cursor) =>
      listBatchItems(
        { finance_obligation_batch_items: t } as never,
        't1',
        { id: 'b1', organization_id: 's1' },
        { limit: 2, cursor } as never,
      ),
    );
    expect(pages).toBe(3);
    expect(ids).toEqual(range(1, 5).map((s) => itemRow(s).id));
  });
});

describe('G4.2 V1 finance lists: LIVE_KEYSET behaviour under concurrent change', () => {
  it('fee items: an insert ahead of the cursor appears, one behind does not, a delete of the last returned row never duplicates or stalls', async () => {
    const t = table([2, 4, 6, 8, 10].map((n) => feeRow(n)));
    const { ids } = await walk<string>(
      (cursor) =>
        listFeeItems({ finance_fee_items: t } as never, 't1', scope, {
          limit: 2,
          cursor,
        } as never),
      (page) => {
        if (page !== 1) return;
        t.rows.push(feeRow(1), feeRow(9)); // behind and ahead of the cursor
        t.rows.splice(
          t.rows.findIndex((r) => r.id === uuid(4)),
          1,
        );
        t.rows.find((r) => r.id === uuid(6))!.status = 'superseded'; // mutable non-key
      },
    );
    expect(ids).toEqual([2, 4, 6, 8, 9, 10].map(uuid));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('reversals: a row deleted ahead of the cursor disappears without a duplicate', async () => {
    const t = table(range(1, 6).map((n) => adjRow(n)));
    const { ids } = await walk<string>(
      (cursor) =>
        listAdjustments(
          { ledger_adjustments: t } as never,
          't1',
          scope,
          'reversal',
          { limit: 2, cursor } as never,
        ),
      (page) => {
        if (page === 1)
          t.rows.splice(
            t.rows.findIndex((r) => r.id === uuid(5)),
            1,
          );
      },
    );
    expect(ids).toEqual([1, 2, 3, 4, 6].map(uuid));
  });
});

describe('G4.2 V1 finance lists: tenant and school scope on every page', () => {
  it('fee items and reversals never return another tenant or an out-of-scope school, even from a foreign cursor', async () => {
    const rows = (mk: (n: number, t?: string, s?: string) => Row) => [
      ...range(1, 4).map((n) => mk(n)),
      mk(5, 't2', 's1'),
      mk(6, 't1', 's9'),
      mk(7, 't2', 's9'),
    ];
    const fee = table(rows(feeRow));
    const adj = table(rows((n, tn, s) => adjRow(n, tn, s)));
    const feeWalk = await walk<string>((c) =>
      listFeeItems({ finance_fee_items: fee } as never, 't1', scope, {
        limit: 2,
        cursor: c,
      } as never),
    );
    const adjWalk = await walk<string>((c) =>
      listAdjustments(
        { ledger_adjustments: adj } as never,
        't1',
        scope,
        'reversal',
        { limit: 2, cursor: c } as never,
      ),
    );
    expect(feeWalk.ids).toEqual(range(1, 4).map(uuid));
    expect(adjWalk.ids).toEqual(range(1, 4).map(uuid));
    // A cursor taken from a foreign tenant's row only seeks; scope is re-derived.
    const foreign = await listFeeItems(
      { finance_fee_items: fee } as never,
      't1',
      scope,
      { limit: 100, cursor: uuid(0) } as never,
    );
    expect(foreign.data.map((d) => d.id)).toEqual(range(1, 4).map(uuid));
    const asked = await listFeeItems(
      { finance_fee_items: fee } as never,
      't1',
      scope,
      { organization_id: 's9' } as never,
    );
    expect(asked.data).toEqual([]);
  });

  it('allocations are bound to the scoped settlement, its school and tenant', async () => {
    jest.mocked(loadLedgerSettlement).mockResolvedValue({
      id: 'set-1',
      organizationId: 's1',
      state: 'confirmed',
      currency: 'KES',
      amount: new Prisma.Decimal('10'),
      netAllocated: new Prisma.Decimal('0'),
      returned: new Prisma.Decimal('0'),
      reserved: new Prisma.Decimal('0'),
      unallocated: new Prisma.Decimal('10'),
    } as never);
    const t = table([
      ...range(1, 5).map((n) => allocRow(n)),
      allocRow(6, 'set-2'),
      allocRow(7, 'set-1', 't2'),
      allocRow(8, 'set-1', 't1', 's9'),
    ]);
    const prisma = {
      $transaction: (fn: (tx: unknown) => unknown) =>
        fn({ ledger_allocations: t }),
    };
    const { ids, pages } = await walk<string>((cursor) =>
      listSettlementAllocations(prisma as never, 't1', scope, 'set-1', {
        limit: 2,
        cursor,
      } as never),
    );
    expect(pages).toBe(3);
    expect(ids).toEqual(range(1, 5).map(uuid));
    expect(jest.mocked(loadLedgerSettlement).mock.calls[0][1]).toMatchObject({
      tenantId: 't1',
      settlementId: 'set-1',
      scope,
    });
  });

  it('batch items are bound to the scoped batch, its school and tenant', async () => {
    const t = table([
      ...range(1, 3).map((s) => itemRow(s)),
      itemRow(4, 'b2'),
      itemRow(5, 'b1', 't2'),
      itemRow(6, 'b1', 't1', 's9'),
    ]);
    const { ids } = await walk<number>((cursor) =>
      listBatchItems(
        { finance_obligation_batch_items: t } as never,
        't1',
        { id: 'b1', organization_id: 's1' },
        { limit: 2, cursor } as never,
      ),
    );
    expect(ids).toEqual(range(1, 3).map((s) => itemRow(s).id));
  });

  it('NOT_PROVEN: cursor integrity binding (API_DESIGN_SPEC §1: endpoint/filter/scope-bound, authenticated cursor). These cursors are a bare last key; a well-formed forged key is accepted and only seeks, so wrong-filter/wrong-endpoint cursors are not rejected. Proven here only: such a cursor cannot widen scope', async () => {
    const t = table([feeRow(1), feeRow(2), feeRow(3, 't2')]);
    const out = await listFeeItems(
      { finance_fee_items: t } as never,
      't1',
      scope,
      { cursor: uuid(1) } as never,
    );
    expect(out.data.map((d) => d.id)).toEqual([uuid(2)]);
  });
});
