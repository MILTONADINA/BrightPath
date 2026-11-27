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
