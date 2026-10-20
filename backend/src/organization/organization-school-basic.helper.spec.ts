import type { PrismaService } from '../prisma/prisma.service';
import { loadSchoolBasic } from './organization-school-basic.helper';

/**
 * INV-TENANCY-013 / BUG-03. The fake evaluates the WHERE sent to Prisma, so a
 * missing school predicate returns the sibling school (the reproduced leak).
 */
type Row = Record<string, unknown>;
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') return (cond as Row[]).every((c) => matches(row, c));
    const value = row[key];
    if (cond && typeof cond === 'object') {
      return (cond as { in: unknown[] }).in.includes(value);
    }
    return value === cond;
  });
}
const orgs: Row[] = [
  { id: 'school-1', tenant_id: 'tenant-a', name: 'One', settings: null },
  { id: 'school-2', tenant_id: 'tenant-a', name: 'Two', settings: null },
  { id: 'school-b', tenant_id: 'tenant-b', name: 'Other', settings: null },
];
const prisma = {
  organizations: {
    findFirst: jest.fn(
      async ({ where }: { where: Row }) =>
        orgs.find((o) => matches(o, where)) ?? null,
    ),
  },
} as unknown as PrismaService;

const school1 = { tenantWide: false, organizationIds: ['school-1'] };

describe('loadSchoolBasic (GET /organization/schools/:id/basic)', () => {
  it('returns the actor own school', async () => {
    await expect(
      loadSchoolBasic(prisma, 'tenant-a', 'school-1', school1),
    ).resolves.toMatchObject({ id: 'school-1', name: 'One' });
  });

  it('returns null (404 upstream) for the sibling school', async () => {
    await expect(
      loadSchoolBasic(prisma, 'tenant-a', 'school-2', school1),
    ).resolves.toBeNull();
  });

  it('returns null for another tenant school, even for a tenant-wide actor', async () => {
    await expect(
      loadSchoolBasic(prisma, 'tenant-a', 'school-b', {
        tenantWide: true,
        organizationIds: [],
      }),
    ).resolves.toBeNull();
  });

  it('lets a tenant-wide actor read any school of its own tenant', async () => {
    await expect(
      loadSchoolBasic(prisma, 'tenant-a', 'school-2', {
        tenantWide: true,
        organizationIds: [],
      }),
    ).resolves.toMatchObject({ id: 'school-2' });
  });

  it('an actor with no school scope matches nothing', async () => {
    await expect(
      loadSchoolBasic(prisma, 'tenant-a', 'school-1', {
        tenantWide: false,
        organizationIds: [],
      }),
    ).resolves.toBeNull();
  });
});
