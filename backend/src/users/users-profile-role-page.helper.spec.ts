import { PrismaService } from '../prisma/prisma.service';
import { getProfilesWithRolesPage } from './users-profile-role-page.helper';

describe('getProfilesWithRolesPage W010 pagination', () => {
  it('reports continuation for a 101-profile tenant and normalizes role aliases', async () => {
    const profiles = Array.from({ length: 101 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      full_name: `Tagged User ${index + 1}`,
      email: `tagged-${index + 1}@example.test`,
      phone: null,
      status: 'active',
      created_at: new Date('2026-08-17T00:00:00.000Z'),
    }));
    const prisma = {
      profiles: {
        findMany: jest.fn().mockResolvedValue(profiles),
        count: jest.fn().mockResolvedValue(101),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { user_id: profiles[0].id, role: 'school_owner' },
          ]),
      },
    } as unknown as PrismaService;

    const result = await getProfilesWithRolesPage(prisma, 'tenant-tagged', {
      limit: 100,
      search: 'Tagged User',
    });

    expect(result.items).toHaveLength(100);
    expect(result.items[0]?.roles).toEqual([{ role: 'owner' }]);
    expect(result.pageInfo).toEqual({
      hasMore: true,
      nextCursor: profiles[99].id,
      total: 101,
    });
    expect((prisma.profiles.findMany as jest.Mock).mock.calls[0][0]).toEqual(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-tagged',
          OR: expect.arrayContaining([
            { full_name: { contains: 'Tagged User', mode: 'insensitive' } },
          ]),
        }),
        take: 101,
      }),
    );
  });

  it('preserves a successful final page without a cursor', async () => {
    const row = {
      id: '00000000-0000-4000-8000-000000000777',
      full_name: 'Final Tagged User',
      email: 'final@example.test',
      phone: null,
      status: 'active',
      created_at: new Date('2026-08-17T00:00:00.000Z'),
    };
    const prisma = {
      profiles: {
        findMany: jest.fn().mockResolvedValue([row]),
        count: jest.fn().mockResolvedValue(1),
      },
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
    } as unknown as PrismaService;

    const result = await getProfilesWithRolesPage(prisma, 'tenant-tagged', {});

    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.id).toBe(row.id);
    expect(result.pageInfo).toEqual({
      hasMore: false,
      nextCursor: null,
      total: 1,
    });
  });
});

/**
 * profiles columns are all nullable except id (schema.prisma `model profiles`),
 * and created_at is @db.Timestamptz — no Decimal/money column is selected here,
 * so every asserted value is a plain JS type rather than a serialized string.
 */
interface ProfileRow {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  status: string | null;
  created_at: Date | null;
}

const CREATED_AT = new Date('2026-08-17T00:00:00.000Z');

const profileRow = (suffix: string, name: string): ProfileRow => ({
  id: `00000000-0000-4000-8000-${suffix.padStart(12, '0')}`,
  full_name: name,
  email: `${name.toLowerCase().replace(/\s+/g, '.')}@example.test`,
  phone: null,
  status: 'active',
  created_at: CREATED_AT,
});

const buildPrisma = (options: {
  profiles: ProfileRow[];
  total: number;
  roleRows?: { user_id: string; role: string }[];
}) => {
  const profilesFindMany = jest.fn().mockResolvedValue(options.profiles);
  const profilesCount = jest.fn().mockResolvedValue(options.total);
  const rolesFindMany = jest.fn().mockResolvedValue(options.roleRows ?? []);
  return {
    prisma: {
      profiles: { findMany: profilesFindMany, count: profilesCount },
      user_roles: { findMany: rolesFindMany },
    } as unknown as PrismaService,
    profilesFindMany,
    profilesCount,
    rolesFindMany,
  };
};

describe('getProfilesWithRolesPage keyset cursor', () => {
  it('pairs profile and projected-role visibility to the authorizing school', async () => {
    const profile = profileRow('101', 'School A User');
    const { prisma, profilesFindMany, profilesCount, rolesFindMany } =
      buildPrisma({ profiles: [profile], total: 1 });

    await getProfilesWithRolesPage(
      prisma,
      'tenant-school-scope',
      {},
      { tenantWide: false, organizationIds: ['school-a'] },
    );

    expect(profilesFindMany.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-school-scope',
      organization_id: { in: ['school-a'] },
    });
    expect(profilesCount.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-school-scope',
      organization_id: { in: ['school-a'] },
    });
    expect(rolesFindMany.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-school-scope',
      user_id: { in: [profile.id] },
      organization_id: { in: ['school-a'] },
    });
  });

  it('advances past the cursor while keeping every query tenant-scoped', async () => {
    const first = profileRow('101', 'Ada Lovelace');
    const second = profileRow('102', 'Grace Hopper');
    const cursor = '00000000-0000-4000-8000-000000000100';
    const { prisma, profilesFindMany, profilesCount, rolesFindMany } =
      buildPrisma({
        profiles: [first, second],
        total: 42,
      });

    const result = await getProfilesWithRolesPage(
      prisma,
      'tenant-cursor',
      {
        cursor,
        limit: 2,
      },
      { tenantWide: true, organizationIds: [] },
    );

    // Backend Prisma runs as service_role and bypasses RLS: the explicit
    // tenant_id in each where clause is the ONLY isolation on this path.
    expect(profilesFindMany.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-cursor',
      id: { gt: cursor },
    });
    expect(profilesFindMany.mock.calls[0][0].orderBy).toEqual({ id: 'asc' });
    expect(profilesFindMany.mock.calls[0][0].take).toBe(3);
    expect(rolesFindMany.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-cursor',
      user_id: { in: [first.id, second.id] },
    });
    // The count must stay on the unpaged filter, otherwise `total` would shrink
    // on every page the caller walks through.
    expect(profilesCount.mock.calls[0][0]).toEqual({
      where: { tenant_id: 'tenant-cursor' },
    });
    expect(result.pageInfo).toEqual({
      hasMore: false,
      nextCursor: null,
      total: 42,
    });
    expect(result.items.map((item) => item.id)).toEqual([first.id, second.id]);
  });

  it('trims the search term and omits the OR filter when the term is blank', async () => {
    const padded = buildPrisma({ profiles: [], total: 0 });
    await getProfilesWithRolesPage(
      padded.prisma,
      'tenant-search',
      { search: '  Ada  ' },
      { tenantWide: true, organizationIds: [] },
    );
    // An untrimmed term would be sent as `contains: '  Ada  '` and match nothing.
    expect(padded.profilesFindMany.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-search',
      OR: [
        { full_name: { contains: 'Ada', mode: 'insensitive' } },
        { email: { contains: 'Ada', mode: 'insensitive' } },
      ],
    });

    const blank = buildPrisma({ profiles: [], total: 0 });
    await getProfilesWithRolesPage(
      blank.prisma,
      'tenant-search',
      { search: '   ' },
      { tenantWide: true, organizationIds: [] },
    );
    expect(blank.profilesFindMany.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-search',
    });
  });
});

describe('getProfilesWithRolesPage empty page', () => {
  it('returns an empty page without issuing a role lookup for zero users', async () => {
    const { prisma, rolesFindMany } = buildPrisma({ profiles: [], total: 0 });

    const result = await getProfilesWithRolesPage(prisma, 'tenant-empty', {
      search: 'nobody-matches-this',
    });

    expect(result.items).toEqual([]);
    expect(result.pageInfo).toEqual({
      hasMore: false,
      nextCursor: null,
      total: 0,
    });
    // `user_id: { in: [] }` is a pointless round trip on an intentionally
    // unbounded query — it must be skipped entirely.
    expect(rolesFindMany).not.toHaveBeenCalled();
  });
});

describe('getProfilesWithRolesPage role projection', () => {
  it('drops unrecognized role strings and collapses aliases of the same role', async () => {
    const staff = profileRow('201', 'Wanjiku Mwangi');
    const roleless = profileRow('202', 'Kofi Mensah');
    const { prisma } = buildPrisma({
      profiles: [staff, roleless],
      total: 2,
      roleRows: [
        { user_id: staff.id, role: 'finance_officer' },
        { user_id: staff.id, role: 'accountant' },
        { user_id: staff.id, role: 'not_a_real_role' },
        { user_id: staff.id, role: 'teacher' },
      ],
    });

    const result = await getProfilesWithRolesPage(prisma, 'tenant-roles', {});

    // finance_officer and accountant both normalize to `finance`; the unknown
    // string must never reach the client as a raw database value.
    expect(result.items[0]?.roles).toEqual([
      { role: 'finance' },
      { role: 'teacher' },
    ]);
    expect(result.items[1]?.roles).toEqual([]);
    expect(JSON.stringify(result.items)).not.toContain('not_a_real_role');
    expect(result.items[0]).toMatchObject({
      id: staff.id,
      full_name: 'Wanjiku Mwangi',
      email: staff.email,
      phone: null,
      status: 'active',
      created_at: CREATED_AT,
    });
  });

  it('does not attach a role row belonging to a user outside the page', async () => {
    const onPage = profileRow('301', 'Amina Yusuf');
    const { prisma } = buildPrisma({
      profiles: [onPage],
      total: 1,
      roleRows: [
        { user_id: onPage.id, role: 'teacher' },
        { user_id: '00000000-0000-4000-8000-000000000999', role: 'owner' },
      ],
    });

    const result = await getProfilesWithRolesPage(prisma, 'tenant-roles', {});

    expect(result.items).toHaveLength(1);
    expect(result.items[0]?.roles).toEqual([{ role: 'teacher' }]);
  });
});

describe('getProfilesWithRolesPage degenerate limit', () => {
  // limit: 0 cannot arrive over HTTP — ProfileRolePageQueryDto declares
  // @Min(1) and app-setup.ts installs a global ValidationPipe — but `?? 100`
  // is nullish-only, so 0 survives for any in-process caller. Assert the
  // defensive shape rather than a fabricated cursor.
  it('never emits a cursor pointing at a row the caller did not receive', async () => {
    const withheld = profileRow('401', 'Never Returned');
    const { prisma, profilesFindMany, rolesFindMany } = buildPrisma({
      profiles: [withheld],
      total: 5,
    });

    const result = await getProfilesWithRolesPage(prisma, 'tenant-zero', {
      limit: 0,
    });

    expect(profilesFindMany.mock.calls[0][0].take).toBe(1);
    expect(result.items).toEqual([]);
    expect(result.pageInfo.nextCursor).toBeNull();
    expect(result.pageInfo.total).toBe(5);
    expect(rolesFindMany).not.toHaveBeenCalled();
  });
});
