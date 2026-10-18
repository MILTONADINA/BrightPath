import { OrganizationMetricsService } from './organization-metrics.service';

describe('OrganizationMetricsService canonical organization metrics', () => {
  const organizations = {
    findMany: jest.fn(),
    count: jest.fn(),
  };
  const students = { count: jest.fn() };
  const staff = { count: jest.fn() };
  const legacySchools = { findMany: jest.fn(), count: jest.fn() };
  const service = new OrganizationMetricsService({
    organizations,
    students,
    staff,
    schools: legacySchools,
  } as never);

  beforeEach(() => jest.clearAllMocks());

  it('reports the canonical organization created by normal signup', async () => {
    organizations.findMany.mockResolvedValue([
      {
        id: 'org-signup-W012',
        name: 'Signup School W012',
        is_active: true,
        _count: { students: 0, staff: 0 },
      },
    ]);
    organizations.count.mockResolvedValueOnce(1).mockResolvedValueOnce(1);
    students.count.mockResolvedValue(0);
    staff.count.mockResolvedValue(0);

    const result = await service.getOrgMetrics('tenant-W012');

    expect(result.schools).toHaveLength(1);
    expect(result.schools[0]).toEqual({
      id: 'org-signup-W012',
      name: 'Signup School W012',
      status: 'active',
      student_count: 0,
      staff_count: 0,
    });
    expect(result).toMatchObject({ totalSchools: 1, activeSchools: 1 });
    expect(legacySchools.findMany).not.toHaveBeenCalled();
  });

  it('preserves suspension and tagged per-organization populations', async () => {
    organizations.findMany.mockResolvedValue([
      {
        id: 'org-active-W012',
        name: 'Active Campus W012',
        is_active: true,
        _count: { students: 37, staff: 8 },
      },
      {
        id: 'org-suspended-W012',
        name: 'Suspended Campus W012',
        is_active: false,
        _count: { students: 11, staff: 3 },
      },
    ]);
    organizations.count.mockResolvedValueOnce(2).mockResolvedValueOnce(1);
    students.count.mockResolvedValue(48);
    staff.count.mockResolvedValue(11);

    const result = await service.getOrgMetrics('tenant-W012');

    expect(result.schools).toHaveLength(2);
    expect(result.schools).toEqual([
      expect.objectContaining({
        id: 'org-active-W012',
        status: 'active',
        student_count: 37,
        staff_count: 8,
      }),
      expect.objectContaining({
        id: 'org-suspended-W012',
        status: 'suspended',
        student_count: 11,
        staff_count: 3,
      }),
    ]);
    expect(result).toMatchObject({
      totalSchools: 2,
      activeSchools: 1,
      totalStudents: 48,
      totalStaff: 11,
    });
    expect(organizations.count).toHaveBeenNthCalledWith(2, {
      where: { tenant_id: 'tenant-W012', is_active: true },
    });
  });
});
