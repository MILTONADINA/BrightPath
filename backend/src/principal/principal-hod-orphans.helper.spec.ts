import { Prisma } from '@prisma/client';
import { loadOrphanedHods } from './principal-hod-orphans.helper';

function sqlText(query: unknown): string {
  return ((query as Prisma.Sql).strings ?? []).join(' ').replace(/\s+/g, ' ');
}

describe('loadOrphanedHods', () => {
  const tenantWide = { tenantWide: true, organizationIds: [] };
  it('uses a tenant-scoped anti-join and preserves enriched and missing profiles', async () => {
    const queries: Prisma.Sql[] = [];
    const prisma = {
      $queryRaw: jest.fn(async (query: Prisma.Sql) => {
        queries.push(query);
        if (sqlText(query).includes('COUNT(DISTINCT')) return [{ total: 2n }];
        return [
          {
            user_id: '00000000-0000-4000-8000-000000000211',
            full_name: 'Orphan One W012',
            email: 'orphan-one-W012@example.test',
            employee_number: 'EMP-ORPHAN-W012',
          },
          {
            user_id: '00000000-0000-4000-8000-000000000212',
            full_name: '',
            email: '',
            employee_number: null,
          },
        ];
      }),
    };

    const page = await loadOrphanedHods(
      prisma as never,
      '00000000-0000-4000-8000-000000000213',
      tenantWide,
      { limit: 100 },
    );

    expect(page.items).toHaveLength(2);
    expect(page.items).toEqual([
      {
        user_id: '00000000-0000-4000-8000-000000000211',
        full_name: 'Orphan One W012',
        email: 'orphan-one-W012@example.test',
        employee_number: 'EMP-ORPHAN-W012',
      },
      {
        user_id: '00000000-0000-4000-8000-000000000212',
        full_name: '',
        email: '',
        employee_number: undefined,
      },
    ]);
    expect(page).toMatchObject({ total: 2, hasMore: false, nextCursor: null });
    const listSql = sqlText(queries[0]);
    expect(listSql).toContain('SELECT DISTINCT ON (ur.user_id)');
    expect(listSql).toContain('WHERE NOT EXISTS');
    expect(listSql).toContain('ha.end_date IS NULL');
    expect(listSql).not.toContain('LIMIT 500');
    expect(queries[0].values).toEqual(
      expect.arrayContaining(['00000000-0000-4000-8000-000000000213', 101]),
    );
  });

  it('reports a complete first page when more than 500 roles include later orphans', async () => {
    const rows = Array.from({ length: 101 }, (_, index) => ({
      user_id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      full_name: `Orphan ${index + 1} W012`,
      email: `orphan-${index + 1}-W012@example.test`,
      employee_number: null,
    }));
    const prisma = {
      $queryRaw: jest.fn(async (query: Prisma.Sql) =>
        sqlText(query).includes('COUNT(DISTINCT') ? [{ total: 501n }] : rows,
      ),
    };

    const page = await loadOrphanedHods(
      prisma as never,
      '00000000-0000-4000-8000-000000000214',
      tenantWide,
      { limit: 100 },
    );

    expect(page.items).toHaveLength(100);
    expect(page.items[0].full_name).toBe('Orphan 1 W012');
    expect(page).toMatchObject({
      total: 501,
      hasMore: true,
      nextCursor: rows[99].user_id,
    });
  });

  it('finds the tagged orphan beyond 500 already-assigned role rows', async () => {
    const lateOrphan = {
      user_id: '00000000-0000-4000-8000-000000000715',
      full_name: 'Role 501 Orphan W012',
      email: 'role-501-W012@example.test',
      employee_number: 'EMP-501-W012',
    };
    const prisma = {
      $queryRaw: jest.fn(async (query: Prisma.Sql) => {
        const text = sqlText(query);
        if (text.includes('COUNT(DISTINCT')) return [{ total: 1n }];
        return text.includes('LIMIT 500') ? [] : [lateOrphan];
      }),
    };

    const page = await loadOrphanedHods(
      prisma as never,
      '00000000-0000-4000-8000-000000000214',
      tenantWide,
      { limit: 100 },
    );

    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toEqual(lateOrphan);
    expect(page).toMatchObject({ total: 1, hasMore: false });
  });

  it('applies a stable user-id cursor to the next bounded page', async () => {
    const queries: Prisma.Sql[] = [];
    const prisma = {
      $queryRaw: jest.fn(async (query: Prisma.Sql) => {
        queries.push(query);
        return sqlText(query).includes('COUNT(DISTINCT')
          ? [{ total: 101n }]
          : [
              {
                user_id: '00000000-0000-4000-8000-000000000299',
                full_name: 'Final Orphan W012',
                email: 'final-W012@example.test',
                employee_number: null,
              },
            ];
      }),
    };
    const cursor = '00000000-0000-4000-8000-000000000298';

    const page = await loadOrphanedHods(
      prisma as never,
      '00000000-0000-4000-8000-000000000214',
      tenantWide,
      { cursor, limit: 100 },
    );

    expect(page.items).toHaveLength(1);
    expect(page.items[0].user_id).toBe('00000000-0000-4000-8000-000000000299');
    expect(page.hasMore).toBe(false);
    expect(sqlText(queries[0])).toContain('hr.user_id >');
    expect(queries[0].values).toContain(cursor);
  });

  it('preserves a genuine complete empty result', async () => {
    const prisma = {
      $queryRaw: jest.fn(async (query: Prisma.Sql) =>
        sqlText(query).includes('COUNT(DISTINCT') ? [{ total: 0n }] : [],
      ),
    };

    await expect(
      loadOrphanedHods(prisma as never, '', tenantWide, {}),
    ).resolves.toEqual({
      items: [],
      total: 0,
      hasMore: false,
      nextCursor: null,
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('filters both list and total to the route-authorizing schools', async () => {
    const queries: Prisma.Sql[] = [];
    const prisma = {
      $queryRaw: jest.fn(async (query: Prisma.Sql) => {
        queries.push(query);
        return sqlText(query).includes('COUNT(DISTINCT') ? [{ total: 0n }] : [];
      }),
    };

    await loadOrphanedHods(
      prisma as never,
      '00000000-0000-4000-8000-000000000214',
      { tenantWide: false, organizationIds: ['school-a-W012'] },
      {},
    );

    expect(sqlText(queries[0])).toContain('ur.organization_id IN');
    expect(sqlText(queries[1])).toContain('ur.organization_id IN');
    expect(queries[0].values).toContain('school-a-W012');
    expect(queries[1].values).toContain('school-a-W012');
  });
});
