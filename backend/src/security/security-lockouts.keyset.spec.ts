import { DomainException } from '../common/errors/domain.exception';
import {
  prismaKeysetFindMany,
  type KeysetArgs,
} from '../common/testing/prisma-keyset-fake.spec-helper';
import { asPrisma } from '../common/testing/in-memory-where';
import { SecurityLockoutsService } from './security-lockouts.service';

/**
 * INV-VERIFY-203 (pre-flight row G4.2): GET /security/lockouts pages by keyset
 * (created_at desc, id desc), not by offset. Rows inserted or deleted between
 * pages never make a remaining row repeat or vanish, and a cursor is bound to
 * the tenant that read it; every page re-applies the tenant predicate.
 */

type Fact = {
  id: string;
  action: string;
  resource_type: string;
  created_at: Date;
  details: Record<string, unknown>;
};
type Where = { details?: { path: string[]; equals: unknown } };

/** A repeating cursor would loop forever; a traversal fails past this. */
const MAX_PAGES = 20;
const T = (n: number) => new Date(Date.UTC(2026, 11, 1, 0, 0, n));
let seq = 0;
function fact(tenant: string, at: number, marker: number): Fact {
  seq += 1;
  return {
    // ids deliberately NOT in time order, so only the tiebreaker orders ties
    id: `f-${String((seq * 7919) % 1000).padStart(3, '0')}-${seq}`,
    action: 'auth.budget_ceiling_tripped',
    resource_type: 'login_budget',
    created_at: T(at),
    details: {
      tenant_id: tenant,
      route_class: 'login',
      ceiling: 'pair',
      window_seconds: marker,
    },
  };
}

function harness(table: Fact[]) {
  const findMany = jest.fn(
    async ({ where, ...page }: KeysetArgs & { where: Where }) => {
      const matched = table.filter(
        (row) =>
          !where.details ||
          row.details[where.details.path[0]] === where.details.equals,
      );
      return prismaKeysetFindMany(matched, table, page);
    },
  );
  return new SecurityLockoutsService(
    asPrisma({ control_plane_audit_facts: { findMany } }),
  );
}

describe('INV-VERIFY-203 security lockouts LIVE_KEYSET paging', () => {
  const saved = process.env.ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'lockouts-keyset-spec-root-0123456789abcdef';
  });
  afterAll(() => {
    if (saved === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = saved;
  });

  it('no row is skipped or repeated across ties when rows are inserted or deleted between pages', async () => {
    // markers 1..9 for tenant-a; 1-4 share one instant, 5-7 share another
    const table: Fact[] = [
      ...[1, 2, 3, 4].map((m) => fact('tenant-a', 50, m)),
      ...[5, 6, 7].map((m) => fact('tenant-a', 40, m)),
      fact('tenant-a', 30, 8),
      fact('tenant-a', 20, 9),
      fact('tenant-b', 45, 900),
    ];
    const service = harness(table);
    const seen: number[] = [];
    let pages = 0;
    let page = await service.list('tenant-a', { limit: 2 });
    expect(page.pagination).toBe('LIVE_KEYSET');
    seen.push(...page.data.map((e) => e.window_seconds));
    let turn = 0;
    while (page.next_cursor) {
      expect(++pages).toBeLessThanOrEqual(MAX_PAGES);
      turn += 1;
      if (turn === 1) {
        // newer than everything read: LIVE semantics, it is not back-filled
        table.push(fact('tenant-a', 99, 100));
        // a row tied with unread rows, inserted mid-traversal
        table.push(fact('tenant-a', 40, 101));
      }
      if (turn === 2) {
        // delete an unread row: it simply never appears
        table.splice(
          table.findIndex((r) => r.details.window_seconds === 9),
          1,
        );
      }
      page = await service.list('tenant-a', {
        limit: 2,
        cursor: page.next_cursor,
      });
      seen.push(...page.data.map((e) => e.window_seconds));
    }
    expect(new Set(seen).size).toBe(seen.length);
    const original = [1, 2, 3, 4, 5, 6, 7, 8];
    for (const marker of original) expect(seen).toContain(marker);
    expect(seen).not.toContain(9);
    expect(seen).not.toContain(100);
    expect(seen).not.toContain(900);
  });

  it('a cursor read in one tenant is refused in another, and no page crosses tenants', async () => {
    const table: Fact[] = [
      ...[1, 2, 3].map((m) => fact('tenant-a', 10 + m, m)),
      ...[901, 902, 903].map((m) => fact('tenant-b', 10 + (m - 900), m)),
    ];
    const service = harness(table);
    const a1 = await service.list('tenant-a', { limit: 1 });
    expect(a1.next_cursor).toEqual(expect.any(String));
    await expect(
      service.list('tenant-b', { limit: 1, cursor: a1.next_cursor! }),
    ).rejects.toBeInstanceOf(DomainException);
    const seen: number[] = [];
    let pages = 0;
    let page = await service.list('tenant-b', { limit: 1 });
    seen.push(...page.data.map((e) => e.window_seconds));
    while (page.next_cursor) {
      expect(++pages).toBeLessThanOrEqual(MAX_PAGES);
      page = await service.list('tenant-b', {
        limit: 1,
        cursor: page.next_cursor,
      });
      seen.push(...page.data.map((e) => e.window_seconds));
    }
    expect(seen.sort()).toEqual([901, 902, 903]);
  });
});
