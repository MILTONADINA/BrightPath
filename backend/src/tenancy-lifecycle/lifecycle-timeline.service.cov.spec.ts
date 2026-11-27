import { LifecycleTimelineService } from './lifecycle-timeline.service';

describe('LifecycleTimelineService page merge', () => {
  it('orders facts by time then id and returns a cursor when the page is full', async () => {
    const earlier = new Date('2026-01-01T00:00:00Z');
    const later = new Date('2026-02-01T00:00:00Z');
    const idA = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const idB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const row = (id: string, created_at: Date) => ({
      id,
      created_at,
      restriction_id: id,
      suspension_id: id,
      cancellation_id: id,
      offer_id: id,
      transition: 'applied',
      fact: 'requested',
      state: 'active',
      effective_at: null,
      actor_id: null,
      reason: null,
      activated_at: null,
      activated_by: null,
      starts_at: null,
      started_by: null,
    });
    const findMany = jest
      .fn()
      .mockResolvedValueOnce([row(idB, earlier), row(idA, earlier)])
      .mockResolvedValue([]);
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ id: 'tenant-test-1' }),
      },
      tenant_restriction_events: { findMany },
      entitlement_suspension_events: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      tenant_cancellation_events: { findMany: jest.fn().mockResolvedValue([]) },
      tenant_subscription_terms: { findMany: jest.fn().mockResolvedValue([]) },
      tenant_trials: {
        findMany: jest.fn().mockResolvedValue([row(idA, later)]),
      },
    };
    const page = await new LifecycleTimelineService(prisma as never).page(
      'tenant-test-1',
      2,
    );
    expect(page.items.map((item) => item.id)).toEqual([idA, idB]);
    expect(page.next_cursor).toEqual(expect.any(String));
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 'tenant-test-1' },
        take: 3,
      }),
    );
  });
});
