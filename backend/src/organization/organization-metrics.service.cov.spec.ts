import { OrganizationMetricsService } from './organization-metrics.service';
import { loadTenantOnboardingPage } from './organization-onboarding-status.helper';
import { loadSchoolBasic } from './organization-school-basic.helper';

jest.mock('./organization-onboarding-status.helper', () => ({
  loadTenantOnboardingPage: jest.fn(async () => ({
    items: [],
    nextCursor: null,
  })),
}));
jest.mock('./organization-school-basic.helper', () => ({
  loadSchoolBasic: jest.fn(async () => ({ id: 'school-1' })),
  schoolBasicRoleRows: jest.fn((rows: unknown) => rows),
}));
jest.mock('../common/organization-scope.helper', () => ({
  resolveActorRoleRows: jest.fn(async () => [{ role: 'teacher' }]),
  scopeFromRoleRows: jest.fn(() => ({
    tenantWide: false,
    organizationIds: ['school-1'],
  })),
}));

describe('OrganizationMetricsService thin reads', () => {
  const prisma = {
    organizations: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 's1',
          name: 'One',
          is_active: true,
          _count: { students: 2, staff: 1 },
        },
        {
          id: 's2',
          name: 'Two',
          is_active: false,
          _count: { students: 0, staff: 0 },
        },
      ]),
      count: jest.fn().mockResolvedValueOnce(2).mockResolvedValueOnce(1),
    },
    students: { count: jest.fn().mockResolvedValue(2) },
    staff: { count: jest.fn().mockResolvedValue(1) },
    tenants: { findUnique: jest.fn() },
  };
  const service = new OrganizationMetricsService(prisma as never);

  it('maps active and suspended schools', async () => {
    await expect(service.getOrgMetrics('tenant-a')).resolves.toMatchObject({
      totalSchools: 2,
      schools: [
        { id: 's1', status: 'active' },
        { id: 's2', status: 'suspended' },
      ],
    });
  });

  it('forwards onboarding and school reads', async () => {
    await expect(
      service.getTenantOnboardingStatus({ limit: 5 } as never),
    ).resolves.toEqual({
      items: [],
      nextCursor: null,
    });
    expect(loadTenantOnboardingPage).toHaveBeenCalled();
    const scope = { tenantWide: false, organizationIds: ['school-1'] };
    await expect(
      service.getSchoolBasic('tenant-a', 'school-1', scope),
    ).resolves.toEqual({ id: 'school-1' });
    expect(loadSchoolBasic).toHaveBeenCalledWith(
      prisma,
      'tenant-a',
      'school-1',
      scope,
    );
    await expect(
      service.getSchoolBasicForActor('tenant-a', 'school-1', 'user-1'),
    ).resolves.toEqual({
      id: 'school-1',
    });
    prisma.tenants.findUnique.mockResolvedValueOnce(null);
    await expect(service.getOrganizationById('missing')).resolves.toBeNull();
    prisma.tenants.findUnique.mockResolvedValueOnce({
      id: 'tenant-a',
      name: 'T',
    });
    await expect(
      service.getOrganizationById('tenant-a'),
    ).resolves.toMatchObject({ id: 'tenant-a' });
  });
});
