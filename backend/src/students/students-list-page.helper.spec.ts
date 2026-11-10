import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { listStudentsPage } from './students-list-page.helper';

/**
 * Regression: a school-scoped caller (ADR-006 leaf scope) produced
 * `OR: [{ organization_id: { in } }, { organization_id: null }]`.
 * `students.organization_id` is a REQUIRED column, so Prisma rejected the
 * `null` branch with "Argument `organization_id` is missing." (HTTP 500).
 */
function requiredColumnNullFilters(where: unknown, found: string[] = []) {
  if (Array.isArray(where)) {
    where.forEach((entry) => requiredColumnNullFilters(entry, found));
  } else if (where && typeof where === 'object') {
    for (const [key, value] of Object.entries(where)) {
      if (key === 'organization_id' && value === null) found.push(key);
      else requiredColumnNullFilters(value, found);
    }
  }
  return found;
}

function makePrisma() {
  const tx = {
    $queryRaw: jest
      .fn()
      .mockResolvedValue([{ now: new Date('2026-11-10T07:00:00.000Z') }]),
    students: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findFirst: jest.fn().mockResolvedValue(null),
    },
  };
  const prisma = {
    students: tx.students,
    $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, tx };
}

describe('listStudentsPage FR-001/FR-002 labels', () => {
  it('FR-002 labels cohort_total as a SNAPSHOT read in the same transaction as the page', async () => {
    const { prisma, tx } = makePrisma();
    tx.students.count.mockResolvedValue(7);
    tx.students.findMany.mockResolvedValue([{ id: 's1' }, { id: 's2' }]);

    const result = await listStudentsPage(
      prisma,
      'tenant-1',
      { page: 1, limit: 2 },
      { organization_id: { in: ['school-1'] } },
    );

    expect(result.meta).toMatchObject({
      total: 7,
      cohort_total: 7,
      page_count: 2,
      hasMore: true,
      completeness: 'SNAPSHOT',
      as_of: '2026-11-10T07:00:00.000Z',
    });
    expect(result.meta).toHaveProperty(
      'scope_digest',
      expect.stringMatching(/^[a-f0-9]{64}$/),
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
    });
  });

  it('FR-001 the count excludes students outside the school scope (predicate in the count WHERE)', async () => {
    const { prisma, tx } = makePrisma();
    const scope = { organization_id: { in: ['school-1'] } };

    await listStudentsPage(prisma, 'tenant-1', { page: 1, limit: 20 }, scope);

    expect(tx.students.count.mock.calls[0][0].where).toMatchObject({
      tenant_id: 'tenant-1',
      ...scope,
    });
    expect(tx.students.count.mock.calls[0][0].where).toBe(
      tx.students.findMany.mock.calls[0][0].where,
    );
  });
});

describe('listStudentsPage organization scope', () => {
  it('declares students.organization_id as a required column in the Prisma schema', () => {
    const schema = readFileSync(
      join(__dirname, '..', '..', 'prisma', 'schema.prisma'),
      'utf8',
    );
    const model = /^model students \{[\s\S]*?^\}/m.exec(schema)?.[0] ?? '';
    expect(model).toMatch(/^\s+organization_id\s+String\s+@db\.Uuid/m);
  });

  it('never filters the required organization_id column by null for a school-scoped caller', async () => {
    const { prisma, tx } = makePrisma();
    await listStudentsPage(
      prisma as never,
      'tenant-1',
      {},
      requiredOrganizationRecordScopeWhere({
        tenantWide: false,
        organizationIds: ['school-a'],
      }),
    );
    const where = tx.students.findMany.mock.calls[0][0].where;
    expect(requiredColumnNullFilters(where)).toEqual([]);
    expect(where).toEqual({
      tenant_id: 'tenant-1',
      deleted_at: null,
      organization_id: { in: ['school-a'] },
    });
  });

  it('stays confined (matches no school) when the caller has no school scope', async () => {
    const { prisma, tx } = makePrisma();
    await listStudentsPage(
      prisma as never,
      'tenant-1',
      {},
      requiredOrganizationRecordScopeWhere({
        tenantWide: false,
        organizationIds: [],
      }),
    );
    expect(tx.students.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-1',
      deleted_at: null,
      organization_id: { in: [] },
    });
  });

  it('adds no school predicate for a tenant-wide caller', async () => {
    const { prisma, tx } = makePrisma();
    await listStudentsPage(
      prisma as never,
      'tenant-1',
      {},
      requiredOrganizationRecordScopeWhere({
        tenantWide: true,
        organizationIds: [],
      }),
    );
    expect(tx.students.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-1',
      deleted_at: null,
    });
  });
});
