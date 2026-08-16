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
        findMany: jest.fn().mockResolvedValue([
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
    expect(result.pageInfo).toEqual({ hasMore: false, nextCursor: null, total: 1 });
  });
});
