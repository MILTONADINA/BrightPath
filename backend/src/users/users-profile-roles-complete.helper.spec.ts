import { PayloadTooLargeException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UsersProfileService } from './users-profile.service';

/**
 * F1130 — GET /users/profiles-with-roles used to read `take: 100` profiles and
 * a SHARED `take: 500` across all of their user_roles rows, then return a bare
 * array with no completeness signal. These tests drive the real service against
 * a fixture-backed Prisma double that honours where/skip/take/orderBy, so a
 * revert of the fix genuinely fails them.
 */

type ProfileFixture = {
  id: string;
  tenant_id: string;
  full_name: string;
  email: string;
};
type RoleFixture = { user_id: string; tenant_id: string; role: string };
const TENANT_WIDE = { tenantWide: true, organizationIds: [] } as const;

/**
 * Honours exactly the query shape the sweep sends: tenant predicate, an
 * optional keyset `id.gt` cursor, `orderBy: { id: 'asc' }` and `take`. Any
 * other shape throws, so an unmodelled query cannot pass silently.
 */
function makeDouble(profiles: ProfileFixture[], roles: RoleFixture[]) {
  const profilesFindMany = jest.fn(
    async ({
      where,
      orderBy,
      take,
    }: {
      where: { tenant_id: string; id?: { gt: string } };
      orderBy?: unknown;
      take?: number;
    }) => {
      if (JSON.stringify(orderBy) !== JSON.stringify({ id: 'asc' })) {
        throw new Error('unmodelled orderBy');
      }
      const rows = profiles
        .filter(
          (p) =>
            p.tenant_id === where.tenant_id &&
            (where.id === undefined || p.id > where.id.gt),
        )
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      return take === undefined ? rows : rows.slice(0, take);
    },
  );
  const rolesFindMany = jest.fn(
    async ({
      where,
      take,
    }: {
      where: { tenant_id: string; user_id: { in: string[] } };
      take?: number;
    }) => {
      const ids = new Set(where.user_id.in);
      const rows = roles.filter(
        (r) => r.tenant_id === where.tenant_id && ids.has(r.user_id),
      );
      return (take === undefined ? rows : rows.slice(0, take)).map((r) => ({
        user_id: r.user_id,
        role: r.role,
      }));
    },
  );
  const prisma = {
    profiles: { findMany: profilesFindMany },
    user_roles: { findMany: rolesFindMany },
  } as unknown as PrismaService;
  return {
    service: new UsersProfileService(prisma),
    profilesFindMany,
    rolesFindMany,
  };
}

const profile = (index: number, tenantId = 'tenant-fx'): ProfileFixture => ({
  // Zero-padded so full_name ordering is deterministic and testable.
  id: `profile-fx-${String(index).padStart(4, '0')}`,
  tenant_id: tenantId,
  full_name: `Fixture User ${String(index).padStart(4, '0')}`,
  email: `fixture-${index}@example.test`,
});

describe('getProfilesWithRoles completeness (F1130)', () => {
  it('REGRESSION: returns all 250 tenant profiles, not the first 100', async () => {
    const profiles = Array.from({ length: 250 }, (_, i) => profile(i + 1));
    const { service } = makeDouble(profiles, []);

    const result = await service.getProfilesWithRoles('tenant-fx', TENANT_WIDE);

    expect(result).toHaveLength(250);
    expect(result.map((r) => r.id)).toContain('profile-fx-0250');
  });

  it('REGRESSION: keeps the roles of a profile past the 500-row aggregate cap', async () => {
    const bulkUser = profile(1);
    const tailUser = profile(2);
    const roles: RoleFixture[] = [
      // 500 rows for the first profile exhaust the old shared `take: 500`...
      ...Array.from({ length: 500 }, (_, i) => ({
        user_id: bulkUser.id,
        tenant_id: 'tenant-fx',
        role: `bulk-role-${i}`,
      })),
      // ...so this one used to be silently dropped, and a replace-the-set write
      // seeded from the response would then delete it.
      { user_id: tailUser.id, tenant_id: 'tenant-fx', role: 'tagged-owner' },
    ];
    const { service } = makeDouble([bulkUser, tailUser], roles);

    const result = await service.getProfilesWithRoles('tenant-fx', TENANT_WIDE);

    const tail = result.find((r) => r.id === tailUser.id);
    expect(tail).toBeDefined();
    expect(tail?.roles).toEqual([{ role: 'tagged-owner' }]);
    expect(result.find((r) => r.id === bulkUser.id)?.roles).toHaveLength(500);
  });

  it('PRESERVATION: merges roles per profile and keeps raw role strings', async () => {
    const [a, b] = [profile(1), profile(2)];
    const { service } = makeDouble(
      [a, b],
      [
        { user_id: a.id, tenant_id: 'tenant-fx', role: 'teacher' },
        { user_id: a.id, tenant_id: 'tenant-fx', role: 'school_admin' },
        { user_id: b.id, tenant_id: 'tenant-fx', role: 'parent' },
      ],
    );

    const result = await service.getProfilesWithRoles('tenant-fx', TENANT_WIDE);

    expect(result).toHaveLength(2);
    // Raw, un-normalized: the legacy endpoint never aliased school_admin.
    expect(result[0].roles).toEqual([
      { role: 'teacher' },
      { role: 'school_admin' },
    ]);
    expect(result[1].roles).toEqual([{ role: 'parent' }]);
  });

  it('PRESERVATION: a genuinely empty tenant still returns an empty array', async () => {
    const { service } = makeDouble([profile(1, 'other-fx')], []);

    const result = await service.getProfilesWithRoles('tenant-fx', TENANT_WIDE);

    expect(result).toEqual([]);
  });

  it('PRESERVATION: never leaks another tenant profile or role', async () => {
    const mine = profile(1);
    const theirs = profile(1, 'other-fx');
    const { service } = makeDouble(
      [mine, theirs],
      [
        { user_id: mine.id, tenant_id: 'tenant-fx', role: 'teacher' },
        { user_id: mine.id, tenant_id: 'other-fx', role: 'foreign-role' },
      ],
    );

    const result = await service.getProfilesWithRoles('tenant-fx', TENANT_WIDE);

    expect(result.map((r) => r.tenant_id)).toEqual(['tenant-fx']);
    expect(result[0].roles).toEqual([{ role: 'teacher' }]);
  });

  it('PRESERVATION: profiles come back ordered by full_name', async () => {
    const profiles = [profile(3), profile(1), profile(2)];
    const { service } = makeDouble(profiles, []);

    const result = await service.getProfilesWithRoles('tenant-fx', TENANT_WIDE);

    expect(result.map((r) => r.full_name)).toEqual([
      'Fixture User 0001',
      'Fixture User 0002',
      'Fixture User 0003',
    ]);
  });

  it('REGRESSION: fails closed past the ceiling instead of truncating', async () => {
    const profiles = Array.from({ length: 5001 }, (_, i) => profile(i + 1));
    const { service } = makeDouble(profiles, []);

    await expect(
      service.getProfilesWithRoles('tenant-fx', TENANT_WIDE),
    ).rejects.toThrow(PayloadTooLargeException);
  });
});
