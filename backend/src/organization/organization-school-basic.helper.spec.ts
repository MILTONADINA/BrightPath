import type { PrismaService } from '../prisma/prisma.service';
import { matches, type Row } from '../common/testing/in-memory-where';
import { ROLE_HIERARCHY } from '../auth/app-roles';
import {
  loadSchoolBasic,
  schoolBasicRoleRows,
} from './organization-school-basic.helper';

/**
 * INV-TENANCY-013 / BUG-03. The fake evaluates the WHERE sent to Prisma, so a
 * missing school predicate returns the sibling school (the reproduced leak).
 */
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

describe('schoolBasicRoleRows level boundaries (tenant-wide levels 10-49)', () => {
  const nullOrg = (role: string) => [{ role, organization_id: null }];

  it.each([
    ['owner', 10],
    ['academic_advisor', 48],
  ])('keeps a school-less %s row (level %i, inside 10-49)', (role, level) => {
    expect(ROLE_HIERARCHY[role]).toBe(level);
    expect(schoolBasicRoleRows(nullOrg(role))).toHaveLength(1);
  });

  it.each([
    ['platform_admin', 5],
    ['librarian', 50],
  ])('drops a school-less %s row (level %i, outside 10-49)', (role, level) => {
    expect(ROLE_HIERARCHY[role]).toBe(level);
    expect(schoolBasicRoleRows(nullOrg(role))).toHaveLength(0);
  });

  it('always keeps a school-bound row, whatever its role', () => {
    expect(
      schoolBasicRoleRows([{ role: 'parent', organization_id: 'school-1' }]),
    ).toHaveLength(1);
  });

  it('drops a school-less row whose role does not normalize', () => {
    expect(schoolBasicRoleRows(nullOrg('not-a-role'))).toHaveLength(0);
  });
});
