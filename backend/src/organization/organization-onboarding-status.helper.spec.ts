import { BadRequestException } from '@nestjs/common';
import { loadTenantOnboardingPage } from './organization-onboarding-status.helper';

describe('loadTenantOnboardingPage', () => {
  const tenants = {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
  };
  const prisma = { tenants } as never;
  const now = new Date('2026-08-17T12:00:00.000Z');

  beforeEach(() => jest.clearAllMocks());

  it('derives complete, in-progress, and stalled states from onboarding activity', async () => {
    tenants.findMany.mockResolvedValue([
      {
        id: 'tenant-complete-W012',
        name: 'Complete W012',
        created_at: new Date('2026-07-01T00:00:00.000Z'),
        onboarding_state: [
          {
            completed_steps: ['profile-W012', 'school-W012'],
            total_steps: 2,
            completed_at: new Date('2026-08-16T09:00:00.000Z'),
            last_updated_at: new Date('2026-08-16T08:00:00.000Z'),
            started_at: new Date('2026-08-15T08:00:00.000Z'),
          },
        ],
      },
      {
        id: 'tenant-progress-W012',
        name: 'Progress W012',
        created_at: new Date('2026-08-15T00:00:00.000Z'),
        onboarding_state: [
          {
            completed_steps: ['profile-W012'],
            total_steps: 4,
            completed_at: null,
            last_updated_at: new Date('2026-08-17T10:00:00.000Z'),
            started_at: new Date('2026-08-15T00:00:00.000Z'),
          },
        ],
      },
      {
        id: 'tenant-stalled-W012',
        name: 'Stalled W012',
        created_at: new Date('2026-07-01T00:00:00.000Z'),
        onboarding_state: [
          {
            completed_steps: ['profile-W012'],
            total_steps: 5,
            completed_at: null,
            last_updated_at: new Date('2026-08-01T10:00:00.000Z'),
            started_at: new Date('2026-07-31T00:00:00.000Z'),
          },
        ],
      },
    ]);
    tenants.count.mockResolvedValue(3);

    const page = await loadTenantOnboardingPage(prisma, { limit: 50 }, now);

    expect(page.items).toHaveLength(3);
    expect(
      page.items.map(({ tenant_id, status, completion_percent }) => ({
        tenant_id,
        status,
        completion_percent,
      })),
    ).toEqual([
      {
        tenant_id: 'tenant-complete-W012',
        status: 'complete',
        completion_percent: 100,
      },
      {
        tenant_id: 'tenant-progress-W012',
        status: 'in_progress',
        completion_percent: 25,
      },
      {
        tenant_id: 'tenant-stalled-W012',
        status: 'stalled',
        completion_percent: 20,
      },
    ]);
    expect(page.items[1].last_activity_at).toBe('2026-08-17T10:00:00.000Z');
    expect(page).toMatchObject({ total: 3, hasMore: false, nextCursor: null });
  });

  it('returns all 51 tenants through a stable keyset without a false all-clear page', async () => {
    const firstRows = Array.from({ length: 51 }, (_, index) => ({
      id: `tenant-page-${String(index + 1).padStart(3, '0')}-W012`,
      name: `Tenant ${index + 1} W012`,
      created_at: new Date(Date.UTC(2026, 7, 17, 0, 0, 51 - index)),
      onboarding_state: [],
    }));
    tenants.findMany
      .mockResolvedValueOnce(firstRows)
      .mockResolvedValueOnce([firstRows[50]]);
    tenants.count.mockResolvedValue(51);
    tenants.findUnique.mockResolvedValue({
      id: firstRows[49].id,
      created_at: firstRows[49].created_at,
    });

    const first = await loadTenantOnboardingPage(prisma, { limit: 50 }, now);
    const second = await loadTenantOnboardingPage(
      prisma,
      { limit: 50, cursor: first.nextCursor! },
      now,
    );

    expect(first.items).toHaveLength(50);
    expect(first).toMatchObject({
      total: 51,
      hasMore: true,
      nextCursor: firstRows[49].id,
    });
    expect(second.items).toHaveLength(1);
    expect(second.items[0].tenant_id).toBe(firstRows[50].id);
    expect(second).toMatchObject({ total: 51, hasMore: false });
    expect(second.items.map((item) => item.tenant_id)).not.toEqual(
      expect.arrayContaining(first.items.map((item) => item.tenant_id)),
    );
    expect(tenants.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { created_at: { lt: firstRows[49].created_at } },
            {
              created_at: firstRows[49].created_at,
              id: { lt: firstRows[49].id },
            },
          ],
        },
        take: 51,
      }),
    );
  });

  it('preserves a genuine empty platform result', async () => {
    tenants.findMany.mockResolvedValue([]);
    tenants.count.mockResolvedValue(0);

    await expect(
      loadTenantOnboardingPage(prisma, { limit: 25 }, now),
    ).resolves.toEqual({
      items: [],
      total: 0,
      hasMore: false,
      nextCursor: null,
    });
  });

  it('rejects an unknown cursor instead of silently restarting at page one', async () => {
    tenants.findUnique.mockResolvedValue(null);

    await expect(
      loadTenantOnboardingPage(
        prisma,
        { limit: 50, cursor: '00000000-0000-4000-8000-000000000012' },
        now,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tenants.findMany).not.toHaveBeenCalled();
  });
});
