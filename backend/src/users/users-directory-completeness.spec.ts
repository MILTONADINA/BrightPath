import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { getAllTenantProfilesWithRoles } from './users-profile-roles-complete.helper';
import { UsersProfileService } from './users-profile.service';
import { UsersService } from './users.service';

/*
 * Regression specs for the users-module completeness findings (INV-TRUTH-004,
 * INV-TRUTH-007). They were reproduced in users-convergence.repro.spec.ts and
 * are promoted here with the same assertions. The fakes below model the Prisma
 * operators these queries send (`in`, `gt`, `orderBy`, `cursor`, `skip`,
 * `take`, `count`) and throw on anything else, so a query the fake does not
 * model cannot pass silently.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown> | undefined;
type OrderBy =
  Array<Record<string, 'asc' | 'desc'>> | Record<string, 'asc' | 'desc'>;

const TENANT_WIDE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};
const SCHOOL_A: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: ['school-a'],
};

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function matches(row: Row, where: Where): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    const cell = row[key] ?? null;
    if (value === null) return cell === null;
    if (typeof value === 'object') {
      const op = value as Record<string, unknown>;
      if ('in' in op) return (op.in as unknown[]).includes(cell);
      if ('gt' in op) return String(cell) > String(op.gt);
      throw new Error(`unmodelled where operator in ${key}`);
    }
    return cell === value;
  });
}

function sortRows(rows: Row[], orderBy: OrderBy): Row[] {
  const keys = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...rows].sort((a, b) => {
    for (const key of keys) {
      const [field, dir] = Object.entries(key)[0];
      const av = String(a[field] ?? '');
      const bv = String(b[field] ?? '');
      if (av !== bv) {
        const asc = av < bv ? -1 : 1;
        return dir === 'asc' ? asc : -asc;
      }
    }
    return 0;
  });
}

describe('users directory completeness (INV-TRUTH-004)', () => {
  it('GET /users does not present a capped 100-row list as the complete directory', async () => {
    const rows: Row[] = Array.from({ length: 150 }, (_, i) => ({
      id: `u${i}`,
      tenant_id: 't1',
      organization_id: null,
      full_name: `p${i}`,
    }));
    const prisma = {
      profiles: {
        findMany: jest.fn(
          async ({ where, take }: { where: Where; take?: number }) =>
            rows.filter((r) => matches(r, where)).slice(0, take ?? rows.length),
        ),
        count: jest.fn(
          async ({ where }: { where: Where }) =>
            rows.filter((r) => matches(r, where)).length,
        ),
      },
    };
    const service = new UsersService(
      prisma as unknown as PrismaService,
      new UsersProfileService(prisma as unknown as PrismaService),
      {} as never,
    );

    const result = await service.findAll('t1', TENANT_WIDE);

    expect(!Array.isArray(result) || result.length === 150).toBe(true);
  });
});

describe('users directory page envelope (INV-TRUTH-004 / INV-TRUTH-022)', () => {
  // created_at grows with i, so u149 is the newest row.
  const rows: Row[] = Array.from({ length: 150 }, (_, i) => ({
    id: `u${String(i).padStart(3, '0')}`,
    tenant_id: 't1',
    organization_id: i % 2 === 0 ? 'school-a' : 'school-b',
    full_name: `p${i}`,
    created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
  }));

  function directoryService() {
    const prisma = {
      profiles: {
        findMany: jest.fn(
          async ({
            where,
            orderBy,
            cursor,
            skip = 0,
            take,
          }: {
            where: Where;
            orderBy: OrderBy;
            cursor?: { id: string };
            skip?: number;
            take?: number;
          }) => {
            if (
              JSON.stringify(orderBy) !==
              JSON.stringify([{ created_at: 'desc' }, { id: 'desc' }])
            ) {
              throw new Error('unmodelled orderBy');
            }
            const ordered = sortRows(
              rows.filter((r) => matches(r, where)),
              orderBy,
            );
            const start = cursor
              ? ordered.findIndex((r) => r.id === cursor.id) + skip
              : 0;
            if (cursor && start < 0) throw new Error('unknown cursor');
            return ordered
              .slice(start, take ? start + take : undefined)
              .map(clone);
          },
        ),
        count: jest.fn(
          async ({ where }: { where: Where }) =>
            rows.filter((r) => matches(r, where)).length,
        ),
      },
    };
    return {
      prisma,
      service: new UsersService(
        prisma as unknown as PrismaService,
        new UsersProfileService(prisma as unknown as PrismaService),
        {} as never,
      ),
    };
  }

  it('returns the newest bounded page with total and hasMore', async () => {
    const { service } = directoryService();

    const result = await service.findAll('t1', TENANT_WIDE);

    expect(result.data).toHaveLength(100);
    expect(result.data[0].id).toBe('u149');
    expect(result.meta).toEqual({
      total: 150,
      limit: 100,
      hasMore: true,
      nextCursor: expect.any(String),
    });
  });

  it('a cursor walk returns every row exactly once', async () => {
    const { service } = directoryService();
    const seen: string[] = [];
    let cursor: string | undefined;
    for (;;) {
      const page = await service.findAll(
        't1',
        TENANT_WIDE,
        plainToInstance(ListUsersQueryDto, { limit: 40, cursor }),
      );
      seen.push(...page.data.map((r) => r.id));
      if (!page.meta.hasMore) {
        expect(page.meta.nextCursor).toBeNull();
        break;
      }
      cursor = page.meta.nextCursor ?? undefined;
    }

    expect(seen).toHaveLength(150);
    expect(new Set(seen).size).toBe(150);
  });

  it('total is counted under the same school predicate as the page', async () => {
    const { service } = directoryService();

    const result = await service.findAll('t1', SCHOOL_A);

    expect(result.meta.total).toBe(75);
    expect(result.data.every((r) => r.organization_id === 'school-a')).toBe(
      true,
    );
  });

  it('rejects a page size above 100 at the DTO boundary', async () => {
    const dto = plainToInstance(ListUsersQueryDto, { limit: 101 });

    expect((await validate(dto)).length).toBeGreaterThan(0);
  });
});

describe('tenant profile sweep snapshot (INV-TRUTH-007)', () => {
  it('returns every tenant profile when one is renamed between page reads', async () => {
    const rows: Row[] = Array.from({ length: 501 }, (_, i) => {
      const n = String(i).padStart(3, '0');
      return {
        id: `u${n}`,
        tenant_id: 't1',
        organization_id: null,
        full_name: `p${n}`,
      };
    });
    let calls = 0;
    const prisma = {
      profiles: {
        findMany: jest.fn(
          async ({
            where,
            orderBy,
            skip = 0,
            take,
          }: {
            where: Where;
            orderBy: OrderBy;
            skip?: number;
            take: number;
          }) => {
            calls += 1;
            // Rename a not-yet-read profile to sort before the first page.
            if (calls === 2) {
              const late = rows.find((r) => r.id === 'u500');
              if (late) late.full_name = 'a';
            }
            return sortRows(
              rows.filter((r) => matches(r, where)),
              orderBy,
            )
              .slice(skip, skip + take)
              .map(clone);
          },
        ),
      },
      user_roles: { findMany: jest.fn(async () => []) },
    };

    const profiles = await getAllTenantProfilesWithRoles(
      prisma as unknown as PrismaService,
      't1',
      TENANT_WIDE,
    );

    expect(profiles.map((p) => p.id).sort()).toEqual(
      rows.map((r) => r.id).sort(),
    );
  });
});
