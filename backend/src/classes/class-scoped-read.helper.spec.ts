import { NotFoundException } from '@nestjs/common';
import { asPrisma } from '../common/testing/in-memory-where';
import { matches, type Row } from '../common/testing/in-memory-where';
import { findScopedClass } from './class-scoped-read.helper';
import {
  removeScopedClass,
  updateScopedClass,
} from './class-scoped-write.helper';
import {
  assertClassInOrganizationScope,
  assertClassSectionInOrganizationScope,
} from './class-organization-access.helper';

/**
 * INV-TENANCY-013 / BUG-01. The fake evaluates the WHERE the helper sends, so
 * dropping the tenant or school predicate lets the foreign row through.
 */
const table = (rows: Row[]) => ({
  findFirst: jest.fn(
    async ({ where }: { where: Row }) =>
      rows.find((row) => matches(row, where)) ?? null,
  ),
});

const prisma = asPrisma({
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
    // Section with no class: belongs to no school.
    { id: 'sec-no-class', tenant_id: 'tenant-a', classes: null },
  ]),
});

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

  it('admits a section with no class to a tenant-wide reader only', async () => {
    await expect(
      assertClassSectionInOrganizationScope(
        prisma,
        'sec-no-class',
        'tenant-a',
        tenantWide,
      ),
    ).resolves.toMatchObject({ id: 'sec-no-class' });
    await expect(
      assertClassSectionInOrganizationScope(
        prisma,
        'sec-no-class',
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

describe('class writes carry the school predicate (finding 12: no 403 oracle)', () => {
  const writePrisma = asPrisma({
    ...prisma,
    classes: {
      ...prisma.classes,
      update: jest.fn(),
    },
    class_sections: { updateMany: jest.fn() },
    $transaction: jest.fn(),
  });

  it('update of a sibling-school class is a 404, identical to a missing one', async () => {
    const sibling = await updateScopedClass(
      writePrisma,
      'class-s2',
      'tenant-a',
      { name: 'x' },
      school1,
    ).catch((e: Error) => e);
    const missing = await updateScopedClass(
      writePrisma,
      'class-none',
      'tenant-a',
      { name: 'x' },
      school1,
    ).catch((e: Error) => e);
    expect(sibling).toBeInstanceOf(NotFoundException);
    expect((sibling as Error).message).toBe((missing as Error).message);
    expect(writePrisma.classes.update).not.toHaveBeenCalled();
  });

  it('update of an own class writes under the tenant and school it was proven in (INV-TENANCY-001)', async () => {
    await updateScopedClass(
      writePrisma,
      'class-s1',
      'tenant-a',
      { name: 'renamed' },
      school1,
    );
    expect(writePrisma.classes.update).toHaveBeenCalledWith({
      where: {
        id: 'class-s1',
        tenant_id: 'tenant-a',
        organization_id: 'school-1',
      },
      data: { name: 'renamed' },
    });
  });

  it('removal of a sibling-school class is a 404 and deletes nothing', async () => {
    await expect(
      removeScopedClass(writePrisma, 'class-s2', 'tenant-a', school1),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(writePrisma.$transaction).not.toHaveBeenCalled();
  });

  it('re-pointing an own class at a sibling school is still a 403', async () => {
    await expect(
      updateScopedClass(
        writePrisma,
        'class-s1',
        'tenant-a',
        { organization_id: 'school-2' },
        school1,
      ),
    ).rejects.toThrow(/not scoped to the class school/i);
  });
});
