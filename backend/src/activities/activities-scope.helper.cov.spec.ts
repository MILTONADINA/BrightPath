import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import {
  activityOrganizationWhere,
  sessionOrganizationWhere,
} from './activities-scope.helper';

jest.mock('../common/organization-scope.helper', () => ({
  resolveActorCapabilityOrganizationScope: jest.fn(),
}));

const roles = ['activities_admin'];

describe('activities organization scope', () => {
  it('returns an empty predicate for a tenant-wide caller', async () => {
    (resolveActorCapabilityOrganizationScope as jest.Mock).mockResolvedValue({
      tenantWide: true,
      organizationIds: [],
    });
    await expect(
      activityOrganizationWhere({} as never, 'tenant-1', 'actor-1', roles),
    ).resolves.toEqual({});
    await expect(
      sessionOrganizationWhere({} as never, 'tenant-1', 'actor-1', roles),
    ).resolves.toEqual({});
  });

  it('scopes sessions through the parent activity schools', async () => {
    (resolveActorCapabilityOrganizationScope as jest.Mock).mockResolvedValue({
      tenantWide: false,
      organizationIds: ['org-1'],
    });
    await expect(
      activityOrganizationWhere({} as never, 'tenant-1', 'actor-1', roles),
    ).resolves.toEqual({
      organization_id: { in: ['org-1'] },
    });
    await expect(
      sessionOrganizationWhere({} as never, 'tenant-1', 'actor-1', roles),
    ).resolves.toEqual({
      extra_curricular_activities: { organization_id: { in: ['org-1'] } },
    });
    expect(resolveActorCapabilityOrganizationScope).toHaveBeenCalledWith(
      {},
      'tenant-1',
      'actor-1',
      roles,
    );
  });
});
