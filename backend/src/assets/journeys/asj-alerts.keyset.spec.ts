import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { asPrisma } from '../../common/testing/in-memory-where';
import { AssetJourneyAlertsService } from './asj-alerts.service';

/**
 * INV-VERIFY-203 (pre-flight row G4.2): GET /assets/stores/alerts pages by a
 * unique keyset, not by offset. Alerts that appear or clear between pages
 * never make a remaining alert repeat or vanish; a cursor is bound to tenant
 * and school; and every query names both, because Prisma bypasses RLS.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
const ADMIN = '44444444-4444-4444-8444-444444444444';
const NOW = new Date('2026-12-12T12:00:00Z');
const MAX_PAGES = 30;

type Scope = { tenant_id: string; organization_id: string };
type Lot = Scope & {
  item_id: string;
  item_name: string;
  unit: string;
  lot: string;
  expiry: string;
  quantity: string;
};
type Item = Scope & {
  id: string;
  item_name: string;
  unit: string;
  quantity: number;
  reorder_level: Prisma.Decimal | null;
};

/** Values bound right after `<column> =` / `>=` / `<=` in the submitted SQL. */
function bound(sql: Prisma.Sql) {
  const out: Record<string, unknown> = {};
  sql.values.forEach((value, i) => {
    const before = sql.strings[i].trimEnd();
    for (const key of ['tenant_id =', 'organization_id =', '>=', '<='])
      if (before.endsWith(key)) out[key] = value;
  });
  return out;
}

const inScope = (row: Scope, b: Record<string, unknown>) =>
  (!('tenant_id =' in b) || row.tenant_id === b['tenant_id =']) &&
  (!('organization_id =' in b) ||
    row.organization_id === b['organization_id =']);

function harness(state: { items: Item[]; lots: Lot[] }) {
  const db = {
    profiles: {
      findUnique: jest.fn(async () => ({ tenant_id: TENANT })),
    },
    user_roles: {
      findMany: jest.fn(async () => [
        { role: 'admin', organization_id: SCHOOL },
        { role: 'admin', organization_id: OTHER_SCHOOL },
      ]),
    },
    tenants: { findUnique: jest.fn(async () => ({ timezone: 'UTC' })) },
    $queryRaw: jest.fn(async (sql: Prisma.Sql) => {
      const b = bound(sql);
      if (sql.strings.join('?').includes('LEFT JOIN'))
        return state.items.filter((i) => inScope(i, b));
      return state.lots.filter(
        (l) =>
          inScope(l, b) &&
          l.expiry >= (b['>='] as string) &&
          l.expiry <= (b['<='] as string),
      );
    }),
  };
  return new AssetJourneyAlertsService(asPrisma(db));
}

const item = (id: string, over: Partial<Item> = {}): Item => ({
  tenant_id: TENANT,
  organization_id: SCHOOL,
  id,
  item_name: `item ${id}`,
  unit: 'box',
  quantity: 1,
  reorder_level: null,
  ...over,
});
const lot = (itemId: string, name: string, over: Partial<Lot> = {}): Lot => ({
  tenant_id: TENANT,
  organization_id: SCHOOL,
  item_id: itemId,
  item_name: `item ${itemId}`,
  unit: 'box',
  lot: name,
  expiry: '2026-12-20',
  quantity: '5',
  ...over,
});
const id = (n: number) =>
  `55555555-5555-4555-8555-${String(n).padStart(12, '0')}`;

async function traverse(
  service: AssetJourneyAlertsService,
  org: string,
  between: (turn: number) => void = () => undefined,
) {
  const seen: string[] = [];
  let page = await service.list(ADMIN, org, TENANT, undefined, 2, NOW);
  expect(page.pagination).toBe('LIVE_KEYSET');
  seen.push(...page.data.map((a) => `${a.kind}:${a.item_id}:${a.lot}`));
  let turn = 0;
  while (page.next_cursor) {
    turn += 1;
    expect(turn).toBeLessThanOrEqual(MAX_PAGES);
    between(turn);
    page = await service.list(ADMIN, org, TENANT, page.next_cursor, 2, NOW);
    seen.push(...page.data.map((a) => `${a.kind}:${a.item_id}:${a.lot}`));
  }
  return seen;
}

describe('INV-VERIFY-203 store alerts LIVE_KEYSET paging', () => {
  const saved = process.env.ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'alerts-keyset-spec-root-0123456789abcdef';
  });
  afterAll(() => {
    if (saved === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = saved;
  });

  it('no alert is skipped or repeated across tied lots when alerts appear or clear between pages', async () => {
    const state = {
      // three lots of ONE item expiring the SAME day: only the unique
      // unit+lot part of the key separates them
      lots: [lot(id(1), 'A'), lot(id(1), 'B'), lot(id(1), 'C')].concat(
        lot(id(2), 'D', { expiry: '2026-12-25' }),
      ),
      items: [1, 3, 4, 5, 6].map((n) => item(id(n))),
    };
    const service = harness(state);
    const seen = await traverse(service, SCHOOL, (turn) => {
      if (turn === 1) {
        // a new lot sorting BEFORE the cursor (already-read region): LIVE
        // semantics leave it for the next read and shift nothing
        state.lots.push(lot(id(0), 'Z', { expiry: '2026-12-13' }));
        // a low-stock alert clears: it simply never appears
        state.items.find((i) => i.id === id(6))!.quantity = 500;
      }
    });
    expect(new Set(seen).size).toBe(seen.length);
    for (const expected of [
      `EXPIRING_SOON:${id(1)}:A`,
      `EXPIRING_SOON:${id(1)}:B`,
      `EXPIRING_SOON:${id(1)}:C`,
      `EXPIRING_SOON:${id(2)}:D`,
      ...[1, 3, 4, 5].map((n) => `LOW_STOCK:${id(n)}:null`),
    ])
      expect(seen).toContain(expected);
    expect(seen).not.toContain(`LOW_STOCK:${id(6)}:null`);
    expect(seen).toHaveLength(8);
  });

  it('another tenant and another school never appear, and a cursor does not cross schools', async () => {
    const state = {
      lots: [
        lot(id(1), 'A'),
        lot(id(1), 'B'),
        // same school id under another tenant, and another school
        lot(id(7), 'X', { tenant_id: OTHER_TENANT }),
        lot(id(8), 'Y', { organization_id: OTHER_SCHOOL }),
      ],
      items: [
        item(id(3)),
        item(id(9), { tenant_id: OTHER_TENANT }),
        item(id(10), { organization_id: OTHER_SCHOOL }),
      ],
    };
    const service = harness(state);
    const seen = await traverse(service, SCHOOL);
    expect(seen.sort()).toEqual(
      [
        `EXPIRING_SOON:${id(1)}:A`,
        `EXPIRING_SOON:${id(1)}:B`,
        `LOW_STOCK:${id(3)}:null`,
      ].sort(),
    );
    const first = await service.list(ADMIN, SCHOOL, TENANT, undefined, 1, NOW);
    await expect(
      service.list(ADMIN, OTHER_SCHOOL, TENANT, first.next_cursor!, 1, NOW),
    ).rejects.toBeInstanceOf(DomainException);
  });
});
