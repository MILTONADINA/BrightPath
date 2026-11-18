import { contributionRouteContext, engagementView } from './alumni-contribution-engagement.helper';

describe('contribution engagement views', () => {
  it('reads the actor from sub or userId', () => {
    expect(contributionRouteContext({ user: { tenant_id: 'tenant-test-1', sub: 'sub-1' }, organizationScope: { tenantWide: true } } as never)).toEqual({
      tenantId: 'tenant-test-1',
      actorUserId: 'sub-1',
      scope: { tenantWide: true },
    });
    expect(
      contributionRouteContext({ user: { tenant_id: 'tenant-test-1', userId: 'user-1' } } as never).actorUserId,
    ).toBe('user-1');
  });

  it('formats a scheduled instant and leaves a missing one null', () => {
    expect(engagementView('fam-1', 'SCHEDULED', 1, null, null)).toMatchObject({
      scheduled_at: null,
      state: 'SCHEDULED',
      settled: false,
    });
    expect(engagementView('fam-1', 'COMPLETED_EVIDENCED', 2, '2026-06-01T00:00:00.000Z', 'ev-1').scheduled_at).toBe(
      '2026-06-01T00:00:00.000Z',
    );
  });
});
