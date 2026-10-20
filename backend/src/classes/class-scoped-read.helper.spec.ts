import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { findScopedClass } from './class-scoped-read.helper';
import {
  assertClassInOrganizationScope,
  assertClassSectionInOrganizationScope,
} from './class-organization-access.helper';

/**
 * INV-TENANCY-013 / BUG-01. The fake evaluates the WHERE the helper sends, so
 * dropping the tenant or school predicate lets the foreign row through.
 */
type Row = Record<string, unknown>;
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    const value = row[key];
    if (cond && typeof cond === 'object') {
      const c = cond as Row;
      if ('in' in c) return (c.in as unknown[]).includes(value);
      if ('is' in c) return value != null && matches(value as Row, c.is as Row);
      return value != null && matches(value as Row, c);
    }
    return value === cond;
  });
}
const table = (rows: Row[]) => ({
  findFirst: jest.fn(
    async ({ where }: { where: Row }) =>
      rows.find((row) => matches(row, where)) ?? null,
  ),
});

const prisma = {
  classes: table([
    { id: 'class-s1', tenant_id: 'tenant-a', organization_id: 'school-1' },
    { id: 'class-s2', tenant_id: 'tenant-a', organization_id: 'school-2' },
    { id: 'class-b', tenant_id: 'tenant-b', organization_id: 'school-b' },
  ]),
  class_sections: table([
    {
      id: 'sec-s1',
      tenant_id: 'tenant-a',
      classes: { tenant_id: 'tenant-a', organization_id: 'school-1' },
    },
    {
      id: 'sec-s2',
      tenant_id: 'tenant-a',
      classes: { tenant_id: 'tenant-a', organization_id: 'school-2' },
    },
    // Legacy row whose own tenant disagrees with its class's tenant.
    {
      id: 'sec-mismatch',
      tenant_id: 'tenant-b',
      classes: { tenant_id: 'tenant-a', organization_id: 'school-1' },
    },
    {
      id: 'sec-b',
      tenant_id: 'tenant-b',
      classes: { tenant_id: 'tenant-b', organization_id: 'school-b' },
    },
  ]),
} as unknown as PrismaService;

const school1 = { tenantWide: false, organizationIds: ['school-1'] };
const tenantWide = { tenantWide: true, organizationIds: [] };

describe('findScopedClass (GET /classes/:id)', () => {
  it('returns a class of the principal school', async () => {
    await expect(
      findScopedClass(prisma, 'class-s1', 'tenant-a', school1),
    ).resolves.toMatchObject({ id: 'class-s1' });
  });

  it('404s a sibling-school class for a school-1 principal', async () => {
    await expect(
      findScopedClass(prisma, 'class-s2', 'tenant-a', school1),
    ).rejects.toThrow(NotFoundException);
  });

  it('404s a tenant-B class for a tenant-A principal (not a null 200)', async () => {
    await expect(
      findScopedClass(prisma, 'class-b', 'tenant-a', tenantWide),
    ).rejects.toThrow(NotFoundException);
  });

  it('404s a tenant-A class for a tenant-B principal', async () => {
    await expect(
      findScopedClass(prisma, 'class-s1', 'tenant-b', {
        tenantWide: false,
        organizationIds: ['school-b'],
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('lets a tenant-wide principal read any school of its tenant', async () => {
    await expect(
      findScopedClass(prisma, 'class-s2', 'tenant-a', tenantWide),
    ).resolves.toMatchObject({ id: 'class-s2' });
  });
});

describe('assertClassInOrganizationScope (finding 11: no existence oracle)', () => {
  it('404s (not 403) a sibling-school class on a read', async () => {
    await expect(
      assertClassInOrganizationScope(prisma, 'class-s2', 'tenant-a', school1),
    ).rejects.toThrow(NotFoundException);
  });

  it('answers a sibling-school class exactly like a missing one', async () => {
    const sibling = await assertClassInOrganizationScope(
      prisma,
      'class-s2',
      'tenant-a',
      school1,
    ).catch((e: Error) => e.message);
    const missing = await assertClassInOrganizationScope(
      prisma,
      'class-none',
      'tenant-a',
      school1,
    ).catch((e: Error) => e.message);
    expect(sibling).toBe(missing);
  });

  it('admits an own-school class on a read', async () => {
    await expect(
      assertClassInOrganizationScope(prisma, 'class-s1', 'tenant-a', school1),
    ).resolves.toMatchObject({ id: 'class-s1' });
  });
});

describe('assertClassSectionInOrganizationScope (class reads)', () => {
  it('admits a section of the principal school', async () => {
    await expect(
      assertClassSectionInOrganizationScope(
        prisma,
        'sec-s1',
        'tenant-a',
        school1,
      ),
    ).resolves.toMatchObject({ id: 'sec-s1' });
  });

  it('404s a sibling-school section', async () => {
    await expect(
      assertClassSectionInOrganizationScope(
        prisma,
        'sec-s2',
        'tenant-a',
        school1,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('404s a section whose own tenant differs from the caller', async () => {
    await expect(
      assertClassSectionInOrganizationScope(
        prisma,
        'sec-mismatch',
        'tenant-a',
        school1,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('404s a cross-tenant section', async () => {
    await expect(
      assertClassSectionInOrganizationScope(
        prisma,
        'sec-b',
        'tenant-a',
        tenantWide,
      ),
    ).rejects.toThrow(NotFoundException);
  });
});
