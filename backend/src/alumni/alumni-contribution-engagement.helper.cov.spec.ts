import { UnprocessableEntityException } from '@nestjs/common';
import {
  contributionRouteContext,
  dispatchAccept,
  dispatchComplete,
  engagementView,
  UNCONFIGURED_ENGAGEMENT_PORTS,
} from './alumni-contribution-engagement.helper';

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

describe('unconfigured engagement and invalid families', () => {
  it('returns null from every unconfigured port', async () => {
    await expect(UNCONFIGURED_ENGAGEMENT_PORTS.engagementAggregate('t', 'o', 'a')).resolves.toBeNull();
    await expect(UNCONFIGURED_ENGAGEMENT_PORTS.relationshipFacts('t', 'r')).resolves.toBeNull();
    await expect(UNCONFIGURED_ENGAGEMENT_PORTS.schoolCalendar('t', 'o')).resolves.toBeNull();
  });

  it('refuses accept and complete for a finance family', async () => {
    const prisma = {
      alumni_contribution_families: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'fam-1', family: 'finance', state: 'OFFERED', alumni_id: 'alum-1',
          leaf_organization_id: 'org-test-1', engagement_aggregate_id: null,
          scheduled_at: null, completion_evidence_ref: null,
        }),
      },
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const deps = { prisma, audit };
    const ctx = { tenantId: 'tenant-test-1', actorUserId: 'user-test-1', scope: { tenantWide: true, organizationIds: [] } };
    await expect(dispatchAccept(deps as never, ctx, 'fam-1', {} as never)).rejects.toBeInstanceOf(UnprocessableEntityException);
    await expect(dispatchComplete(deps as never, ctx, 'fam-1', {} as never)).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(audit.logAwait).toHaveBeenCalled();
    expect(prisma.alumni_contribution_families.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ id: 'fam-1', tenant_id: 'tenant-test-1' }),
    }));
  });
});
