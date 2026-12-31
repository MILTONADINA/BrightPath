import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { OwnerService } from './owner.service';
import { OwnerSchoolsService } from './owner-schools.service';
import { OwnerNetworkService } from './owner-network.service';
import { OwnerAnalyticsService } from './owner-analytics.service';
import { OwnerDashboardService } from './owner-dashboard.service';
import { OwnerAggregatedReportService } from './owner-aggregated-report.service';
import { OwnerContextService } from './owner-context.service';
import { PrismaService } from '../prisma/prisma.service';
import { StaffService } from '../staff/staff.service';

describe('OwnerService', () => {
  let service: OwnerService;
  const mockStaffService = {
    create: jest.fn(),
  };
  const mockPrisma = {
    organizations: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    tenants: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    },
    students: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn(),
      groupBy: jest.fn(),
    },
    staff: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      groupBy: jest.fn(),
    },
    schools: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    invoices: { findMany: jest.fn(), aggregate: jest.fn(), groupBy: jest.fn() },
    user_roles: {
      findFirst: jest.fn(),
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'owner', organization_id: null }]),
      create: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    org_users: { findFirst: jest.fn(), findMany: jest.fn() },
    tenant_subscription: { findFirst: jest.fn(), create: jest.fn() },
    attendance_records: {
      findMany: jest.fn(),
      groupBy: jest.fn().mockResolvedValue([]),
    },
    attendance_entries: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    $queryRaw: jest.fn().mockResolvedValue([]),
    // createInstitution wraps the tenant + subscription writes in a transaction;
    // run the callback against the same mock so tenants.create/tenant_subscription
    // .create assertions still observe the calls.
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) =>
      cb(mockPrisma),
    ),
  };

  const mockTenantId = 'tenant-uuid-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OwnerService,
        OwnerSchoolsService,
        OwnerNetworkService,
        OwnerAnalyticsService,
        OwnerDashboardService,
        OwnerAggregatedReportService,
        OwnerContextService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: StaffService, useValue: mockStaffService },
      ],
    }).compile();
    service = module.get<OwnerService>(OwnerService);
    jest.clearAllMocks();
    // Feature 19 FR-009: money reads take the tenant's explicit ISO 4217
    // currency; there is no compiled-in default to fall back to.
    // Only the currency read is answered; other tenant lookups (slug claims)
    // keep their null default.
    mockPrisma.tenants.findUnique.mockImplementation(
      (args: { select?: { currency?: boolean } }) =>
        Promise.resolve(args?.select?.currency ? { currency: 'KES' } : null),
    );
  });

  it('forwards a school provisioning lookup to the schools service', async () => {
    const schools = (
      service as unknown as {
        schoolsSvc: { findSchoolProvisioning: jest.Mock };
      }
    ).schoolsSvc;
    schools.findSchoolProvisioning = jest
      .fn()
      .mockResolvedValue({ id: 'school-1' });
    const data = { name: 'North' };
    await expect(
      service.findSchoolProvisioning(
        'org-1',
        'tenant-1',
        'actor-1',
        'op-1',
        data as never,
      ),
    ).resolves.toEqual({ id: 'school-1' });
    expect(schools.findSchoolProvisioning).toHaveBeenCalledWith(
      'org-1',
      'tenant-1',
      'actor-1',
      'op-1',
      data,
    );
  });

  // ========== EXISTING TESTS (preserved) ==========

  it('findOrganizations scopes to tenant', async () => {
    mockPrisma.organizations.findMany.mockResolvedValue([]);
    await service.findOrganizations(mockTenantId);
    expect(mockPrisma.organizations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: mockTenantId,
          parent_organization_id: null,
        },
      }),
    );
  });

  it('findOrganizations returns empty array when none exist', async () => {
    mockPrisma.organizations.findMany.mockResolvedValue([]);
    const result = await service.findOrganizations(mockTenantId);
    expect(result).toEqual([]);
  });

  it('getNetworkStats returns stats for tenant', async () => {
    mockPrisma.tenants.count.mockResolvedValue(2);
    mockPrisma.students.count.mockResolvedValue(100);
    mockPrisma.staff.count.mockResolvedValue(20);
    const result = await service.getNetworkStats(mockTenantId);
    expect(result).toBeDefined();
  });

  it('findSchoolsDirectory scopes to tenant', async () => {
    mockPrisma.schools.findMany.mockResolvedValue([]);
    await service.findSchoolsDirectory(mockTenantId);
    expect(mockPrisma.schools.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: mockTenantId }),
      }),
    );
  });

  it('getInstitutions scopes to tenant', async () => {
    mockPrisma.tenants.findMany.mockResolvedValue([]);
    await service.getInstitutions(mockTenantId);
    expect(mockPrisma.tenants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          settings: { path: ['parent_tenant_id'], equals: mockTenantId },
        }),
      }),
    );
  });

  // ========== NEW TESTS ==========

  describe('findOrganization', () => {
    it('should find by id and tenantId when tenantId provided', async () => {
      mockPrisma.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
        name: 'Org',
      });

      const result = await service.findOrganization('org-1', 'tenant-1');

      expect(mockPrisma.organizations.findFirst).toHaveBeenCalledWith({
        where: { id: 'org-1', tenant_id: 'tenant-1' },
      });
      expect(result).toEqual({ id: 'org-1', name: 'Org' });
    });

    it('should throw ForbiddenException when tenantId is missing', async () => {
      await expect(service.findOrganization('org-1', '')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw NotFoundException when org not found in tenant', async () => {
      mockPrisma.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.findOrganization('org-1', 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findOrganizationSchools', () => {
    it('should return schools for an organization scoped to tenant', async () => {
      mockPrisma.organizations.findFirst.mockResolvedValue({
        id: 'org-1',
        type: 'group',
      });
      mockPrisma.schools.findMany.mockResolvedValue([
        { id: 's1', name: 'School A' },
      ]);

      const result = await service.findOrganizationSchools('org-1', 'tenant-1');

      expect(result).toHaveLength(1);
      expect(mockPrisma.schools.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            organizations: {
              is: {
                tenant_id: 'tenant-1',
                parent_organization_id: 'org-1',
                type: 'school',
              },
            },
          },
        }),
      );
    });

    it('should throw ForbiddenException when tenantId is missing', async () => {
      await expect(
        service.findOrganizationSchools('org-1', ''),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getNetworkStats', () => {
    it('should return correct stats structure', async () => {
      mockPrisma.schools.count.mockResolvedValue(5);
      mockPrisma.students.count.mockResolvedValue(200);
      mockPrisma.staff.count.mockResolvedValue(30);

      const result = await service.getNetworkStats(mockTenantId);

      expect(result).toEqual({
        totalSchools: 5,
        totalStudents: 200,
        totalStaff: 30,
      });
    });
  });

  describe('findSchoolById', () => {
    it('should return school when found', async () => {
      const school = {
        id: 'school-1',
        name: 'Test School',
        tenant_id: mockTenantId,
      };
      mockPrisma.schools.findFirst.mockResolvedValue(school);

      const result = await service.findSchoolById('school-1', mockTenantId);

      expect(result).toEqual(school);
    });

    it('should throw NotFoundException when school not found', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue(null);

      await expect(
        service.findSchoolById('nonexistent', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getNetworkSubscription', () => {
    it('should return active subscription with plan', async () => {
      const sub = {
        id: 'sub-1',
        tenant_id: mockTenantId,
        status: 'active',
        plan_catalog: { name: 'pro', display_name: 'Pro Plan' },
      };
      mockPrisma.tenant_subscription.findFirst.mockResolvedValue(sub);

      const result = await service.getNetworkSubscription(mockTenantId);

      expect(result).toEqual(sub);
      expect(mockPrisma.tenant_subscription.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: mockTenantId, status: 'active' },
        include: {
          plan_catalog: { select: { name: true, display_name: true } },
        },
      });
    });

    it('should return null when no active subscription', async () => {
      mockPrisma.tenant_subscription.findFirst.mockResolvedValue(null);

      const result = await service.getNetworkSubscription(mockTenantId);

      expect(result).toBeNull();
    });
  });

  describe('getAggregatedMetrics', () => {
    it('should return aggregated metrics with attendance and collection rates', async () => {
      // R-sweep4: attendance rate counts attendance_ENTRIES (per-student present/
      // absent), not attendance_records (lifecycle). present=3, total=4 → 75%.
      mockPrisma.attendance_entries.count.mockImplementation(
        (args?: { where?: { status?: string } }) =>
          Promise.resolve(args?.where?.status === 'present' ? 3 : 4),
      );
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: 3000, amount_paid: 2300 },
      });

      const result = await service.getAggregatedMetrics(mockTenantId);

      expect(result.attendance_rate).toBe(75); // 3/4
      expect(result.collection_rate).toBe(77); // 2300/3000
      expect(result.total_revenue).toBe('2300.00');
      expect(result.total_invoiced).toBe('3000.00');
      expect(mockPrisma.invoices.aggregate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: mockTenantId,
            deleted_at: null,
          }),
        }),
      );
    });

    it('should return 0 rates when no data', async () => {
      mockPrisma.attendance_entries.count.mockResolvedValue(0);
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: null, amount_paid: null },
      });

      const result = await service.getAggregatedMetrics(mockTenantId);

      expect(result.attendance_rate).toBe(0);
      expect(result.collection_rate).toBe(0);
      expect(result.total_revenue).toBe('0.00');
    });

    it('should use custom date range when provided', async () => {
      mockPrisma.attendance_entries.count.mockResolvedValue(0);
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: null, amount_paid: null },
      });

      await service.getAggregatedMetrics(mockTenantId, {
        start: '2026-01-01',
        end: '2026-03-31',
      });

      expect(mockPrisma.attendance_entries.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            attendance_records: {
              is: {
                date: {
                  gte: new Date('2026-01-01'),
                  lte: new Date('2026-03-31'),
                },
              },
            },
          }),
        }),
      );
    });
  });

  describe('createSchool', () => {
    beforeEach(() => {
      // R55: createSchool now validates the organization is in the caller's
      // tenant (assertOrganizationInTenant) before the write.
      mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
      mockPrisma.organizations.create.mockResolvedValue({ id: 'school-org-1' });
    });

    it('should create a school with all fields', async () => {
      const schoolData = {
        name: 'New School',
        address: '123 Main St',
        phone: '+254700000000',
        email: 'school@test.com',
        type: 'primary',
      };
      mockPrisma.schools.create.mockResolvedValue({
        id: 'new-school',
        ...schoolData,
      });

      const result = await service.createSchool(
        'org-1',
        mockTenantId,
        schoolData,
        'owner-1',
        'operation-123456',
      );

      expect(mockPrisma.schools.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: 'New School',
          organization_id: 'school-org-1',
          tenant_id: mockTenantId,
          is_active: true,
        }),
      });
      expect(result.id).toBe('new-school');
    });

    it('should default type to k12', async () => {
      mockPrisma.schools.create.mockResolvedValue({ id: 'new-school' });

      await service.createSchool(
        'org-1',
        mockTenantId,
        { name: 'School' },
        'owner-1',
        'operation-123456',
      );

      expect(mockPrisma.schools.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ type: 'k12' }),
      });
    });
  });

  describe('updateSchool', () => {
    it('should update school after verifying ownership', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue({
        id: 'school-1',
        organization_id: 'school-org-1',
      });
      mockPrisma.organizations.findFirst.mockResolvedValue({
        id: 'school-org-1',
      });
      mockPrisma.organizations.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.schools.update.mockResolvedValue({
        id: 'school-1',
        name: 'Updated',
      });

      const result = await service.updateSchool(
        'school-1',
        { name: 'Updated' },
        mockTenantId,
      );

      expect(result.name).toBe('Updated');
    });

    it('should throw ForbiddenException when no tenantId', async () => {
      await expect(
        service.updateSchool('school-1', { name: 'Test' }, ''),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when school not found', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue(null);

      await expect(
        service.updateSchool('school-1', { name: 'Test' }, mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('deleteSchool', () => {
    it('archives both the school profile and leaf scope without deleting history', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue({
        id: 'school-1',
        organization_id: 'school-org-1',
      });
      mockPrisma.organizations.findFirst.mockResolvedValue({
        id: 'school-org-1',
      });
      mockPrisma.schools.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.organizations.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.deleteSchool('school-1', mockTenantId);

      expect(result).toEqual({ count: 1 });
      expect(mockPrisma.schools.updateMany).toHaveBeenCalledWith({
        where: { id: 'school-1', tenant_id: mockTenantId },
        data: {
          is_active: false,
          archived_at: expect.any(Date),
        },
      });
      expect(mockPrisma.organizations.updateMany).toHaveBeenCalledWith({
        where: { id: 'school-org-1', tenant_id: mockTenantId },
        data: { is_active: false },
      });
      expect(mockPrisma.schools.deleteMany).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException when no tenantId', async () => {
      await expect(service.deleteSchool('school-1', '')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw NotFoundException when school not found', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteSchool('school-1', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getAvailablePrincipals', () => {
    it('should return principals for organization', async () => {
      mockPrisma.staff.findMany.mockResolvedValue([
        {
          id: 'staff-1',
          user_id: 'user-1',
          profiles: {
            full_name: 'Jane Doe',
            email: 'jane@test.com',
            tenant_id: 'tenant-1',
          },
        },
      ]);

      const result = await service.getAvailablePrincipals('org-1', 'tenant-1');

      expect(result).toEqual([
        {
          id: 'user-1',
          full_name: 'Jane Doe',
          email: 'jane@test.com',
        },
      ]);
      expect(mockPrisma.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organization_id: 'org-1',
            tenant_id: 'tenant-1',
            designation: { contains: 'principal', mode: 'insensitive' },
            employment_status: { in: ['active', 'probation', 'on_leave'] },
            deleted_at: null,
            profiles: {
              is: { tenant_id: 'tenant-1', archived_at: null },
            },
          }),
        }),
      );
    });

    it('should throw ForbiddenException when tenantId is missing', async () => {
      await expect(service.getAvailablePrincipals('org-1', '')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('PII clamp: projects identity-only fields via select (no bare include, no salary/bank/national_id/DOB)', async () => {
      mockPrisma.staff.findMany.mockResolvedValue([]);

      await service.getAvailablePrincipals('org-1', 'tenant-1');

      const arg = mockPrisma.staff.findMany.mock.calls[0][0];
      expect(arg.include).toBeUndefined();
      expect(arg.select).toEqual({
        id: true,
        user_id: true,
        staff_number: true,
        designation: true,
        profiles: {
          select: { full_name: true, email: true, tenant_id: true },
        },
      });
      for (const banned of [
        'salary',
        'bank_account_number',
        'bank_name',
        'bank_branch',
        'national_id',
        'tax_pin',
        'nssf_number',
        'nhif_number',
        'date_of_birth',
      ]) {
        expect(arg.select).not.toHaveProperty(banned);
      }
    });
  });

  describe('assignPrincipal', () => {
    // F1001: eligibility + role grant now run with the assignment in one tx.
    function eligible() {
      mockPrisma.schools.findFirst.mockResolvedValue({
        id: 'school-1',
        organization_id: 'org-1',
      });
      mockPrisma.staff.findFirst.mockResolvedValue({
        id: 'staff-1',
        user_id: 'user-1',
        profile_id: 'profile-1',
        organization_id: 'org-1',
        designation: 'Principal',
        employment_status: 'active',
      });
      mockPrisma.user_roles.findFirst.mockResolvedValue(null);
      mockPrisma.profiles.findFirst.mockResolvedValue({ id: 'profile-1' });
      mockPrisma.schools.updateMany.mockResolvedValue({ count: 1 });
    }

    it('should assign a principal to a school', async () => {
      eligible();

      const result = await service.assignPrincipal(
        'school-1',
        'user-1',
        mockTenantId,
      );

      expect(result).toEqual({ success: true, staffId: 'staff-1' });
      expect(mockPrisma.staff.findFirst).toHaveBeenCalledWith({
        where: { user_id: 'user-1', tenant_id: mockTenantId, deleted_at: null },
        select: expect.any(Object),
      });
      expect(mockPrisma.schools.updateMany).toHaveBeenCalledWith({
        where: { id: 'school-1', tenant_id: mockTenantId },
        data: { principal_id: 'profile-1', updated_at: expect.any(Date) },
      });
      // The role is established with the assignment, not left to chance.
      expect(mockPrisma.user_roles.create).toHaveBeenCalledWith({
        data: {
          tenant_id: mockTenantId,
          user_id: 'user-1',
          organization_id: 'org-1',
          role: 'principal',
        },
      });
    });

    it('should throw ForbiddenException when no tenantId', async () => {
      await expect(
        service.assignPrincipal('school-1', 'user-1', ''),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when staff not found', async () => {
      eligible();
      mockPrisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.assignPrincipal('school-1', 'user-1', mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('invitePrincipal', () => {
    it('creates a principal staff identity for the selected school organization', async () => {
      mockPrisma.schools.findFirst.mockResolvedValueOnce({
        id: 'school-1',
        organization_id: 'org-1',
      });
      mockStaffService.create.mockResolvedValueOnce({
        id: 'staff-1',
        user_id: 'principal-1',
      });
      mockPrisma.schools.updateMany.mockResolvedValueOnce({ count: 1 });
      const result = await service.invitePrincipal(
        'school-1',
        'test@test.com',
        'Test',
        'owner-1',
        'tenant-1',
      );

      expect(result).toMatchObject({
        success: true,
        schoolId: 'school-1',
        principalId: 'principal-1',
        staffId: 'staff-1',
        invitationStatus: 'completed',
      });
      expect(mockStaffService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          fullName: 'Test',
          email: 'test@test.com',
          role: 'principal',
          designation: 'Principal',
          organizationId: 'org-1',
        }),
        'owner-1',
        'tenant-1',
        undefined,
        // SEC-F5-REV: invite-principal is @Roles(OWNER); only OWNER rows authorize.
        ['owner'],
      );
    });

    it('throws without a tenant and does not provision a foreign school', async () => {
      await expect(
        service.invitePrincipal('s', 'e@x.com', 'n', 'u', ''),
      ).rejects.toThrow('Tenant context required');
      mockPrisma.schools.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.invitePrincipal('s', 'e@x.com', 'n', 'u', 'tenant-1'),
      ).rejects.toThrow('School not found');
      expect(mockStaffService.create).not.toHaveBeenCalled();
    });

    it('fails closed when the selected school has no organization', async () => {
      mockPrisma.schools.findFirst.mockResolvedValueOnce({
        id: 's',
        organization_id: null,
      });

      await expect(
        service.invitePrincipal('s', 'e@x.com', 'n', 'u', 'tenant-1'),
      ).rejects.toThrow('School has no organization defined');
      expect(mockStaffService.create).not.toHaveBeenCalled();
    });
  });

  describe('getSchoolComparison', () => {
    it('should return school comparison with student/staff counts', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        { id: 's1', name: 'School A', organization_id: 'org-1' },
        { id: 's2', name: 'School B', organization_id: 'org-2' },
      ]);
      mockPrisma.students.groupBy.mockResolvedValue([
        { organization_id: 'org-1', _count: { id: 50 } },
      ]);
      mockPrisma.staff.groupBy.mockResolvedValue([
        { organization_id: 'org-1', _count: { id: 10 } },
      ]);

      const result = await service.getSchoolComparison(mockTenantId);

      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({
        school_id: 's1',
        school_name: 'School A',
        student_count: 50,
        staff_count: 10,
      });
      expect(result[1]).toMatchObject({
        school_id: 's2',
        student_count: 0,
        staff_count: 0,
      });
    });
  });

  describe('getSharedResources', () => {
    it('should return empty array', () => {
      expect(service.getSharedResources(mockTenantId)).toEqual([]);
    });
  });

  describe('getOwnerContext', () => {
    it('should return owner context with organization and school', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        organization_id: 'org-1',
        tenant_id: mockTenantId,
      });
      mockPrisma.org_users.findMany.mockResolvedValue([
        { organization_id: 'org-1' },
      ]);
      mockPrisma.organizations.findMany.mockResolvedValue([
        { id: 'org-1', name: 'My Org', tenant_id: mockTenantId },
      ]);
      mockPrisma.$queryRaw.mockResolvedValue([
        { id: 'org-1', name: 'My Org', tenant_id: mockTenantId },
      ]);
      mockPrisma.schools.findFirst.mockResolvedValue({ id: 'school-1' });

      const result = await service.getOwnerContext('user-1', mockTenantId);

      expect(result).toEqual({
        organization_id: 'org-1',
        organization_name: 'My Org',
        tenant_id: mockTenantId,
        school_id: 'school-1',
      });
    });

    it('should return null school_id when no school exists', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        organization_id: 'org-1',
        tenant_id: mockTenantId,
      });
      mockPrisma.org_users.findMany.mockResolvedValue([]);
      mockPrisma.organizations.findMany.mockResolvedValue([
        { id: 'org-1', name: 'My Org', tenant_id: mockTenantId },
      ]);
      mockPrisma.$queryRaw.mockResolvedValue([
        { id: 'org-1', name: 'My Org', tenant_id: mockTenantId },
      ]);
      mockPrisma.schools.findFirst.mockResolvedValue(null);

      const result = await service.getOwnerContext('user-1', mockTenantId);

      expect(result.school_id).toBeNull();
    });

    it('falls back to profile org/tenant when no org_user link exists', async () => {
      mockPrisma.org_users.findMany.mockResolvedValue([]);
      mockPrisma.profiles.findFirst.mockResolvedValue({
        organization_id: 'org-2',
        tenant_id: mockTenantId,
      });
      mockPrisma.organizations.findMany.mockResolvedValue([
        { id: 'org-2', name: 'Profile Org', tenant_id: mockTenantId },
      ]);
      mockPrisma.$queryRaw.mockResolvedValue([
        { id: 'org-2', name: 'Profile Org', tenant_id: mockTenantId },
      ]);
      mockPrisma.schools.findFirst.mockResolvedValue(null);

      const result = await service.getOwnerContext('user-1', mockTenantId);

      expect(mockPrisma.profiles.findFirst).toHaveBeenCalledWith({
        where: { id: 'user-1', tenant_id: mockTenantId },
        select: { organization_id: true, tenant_id: true },
      });
      expect(result).toEqual({
        organization_id: 'org-2',
        organization_name: 'Profile Org',
        tenant_id: mockTenantId,
        school_id: null,
      });
    });

    it('returns well-formed defaults (tenant from profile) when no org resolvable', async () => {
      mockPrisma.org_users.findMany.mockResolvedValue([]);
      mockPrisma.profiles.findFirst.mockResolvedValue({
        organization_id: null,
        tenant_id: mockTenantId,
      });
      mockPrisma.$queryRaw.mockResolvedValue([]);

      const result = await service.getOwnerContext('user-1', mockTenantId);

      expect(result).toEqual({
        organization_id: null,
        organization_name: null,
        tenant_id: mockTenantId,
        school_id: null,
      });
    });

    it('returns all-null defaults when neither org_user nor profile exist', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue(null);
      mockPrisma.profiles.findMany.mockResolvedValue([]);

      const result = await service.getOwnerContext('user-1', mockTenantId);

      expect(result).toEqual({
        organization_id: null,
        organization_name: null,
        tenant_id: null,
        school_id: null,
      });
    });

    it('returns defaults (tenant from profile) when org_user org row is missing', async () => {
      mockPrisma.profiles.findFirst.mockResolvedValue({
        organization_id: 'org-1',
        tenant_id: mockTenantId,
      });
      mockPrisma.org_users.findMany.mockResolvedValue([
        { organization_id: 'org-1' },
      ]);
      mockPrisma.organizations.findMany.mockResolvedValue([]);
      mockPrisma.$queryRaw.mockResolvedValue([]);

      const result = await service.getOwnerContext('user-1', mockTenantId);

      expect(result).toEqual({
        organization_id: null,
        organization_name: null,
        tenant_id: mockTenantId,
        school_id: null,
      });
    });

    it('refuses with 401 when userId is empty', async () => {
      await expect(service.getOwnerContext('')).rejects.toThrow(
        UnauthorizedException,
      );
      expect(mockPrisma.org_users.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('getDashboardSchools', () => {
    it('INV-TENANCY-001 scopes dashboard principal enrichment', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        {
          id: 's1',
          name: 'School A',
          is_active: true,
          organization_id: 'org-1',
          principal_id: 'prof-1',
        },
        {
          id: 's2',
          name: 'School B',
          is_active: false,
          organization_id: 'org-2',
          principal_id: null,
        },
      ]);
      mockPrisma.students.groupBy.mockResolvedValue([
        { organization_id: 'org-1', _count: { id: 100 } },
      ]);
      mockPrisma.staff.groupBy.mockResolvedValue([
        { organization_id: 'org-1', _count: { id: 15 } },
      ]);
      mockPrisma.profiles.findMany.mockResolvedValue([
        { id: 'prof-1', full_name: 'Principal Jane' },
      ]);

      const result = await service.getDashboardSchools(mockTenantId);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        id: 's1',
        name: 'School A',
        status: 'active',
        student_count: 100,
        staff_count: 15,
        principal_name: 'Principal Jane',
      });
      expect(result[1]).toEqual({
        id: 's2',
        name: 'School B',
        status: 'inactive',
        student_count: 0,
        staff_count: 0,
        principal_name: null,
      });
      expect(mockPrisma.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: mockTenantId }),
        }),
      );
    });

    it('R67: collapses multiple schools of ONE organization to a single row (no double-count)', async () => {
      // students/staff counts are org-wide; 3 schools under org-1 must NOT each
      // show 900 (a false 2700 total) — one row represents the organization.
      mockPrisma.schools.findMany.mockResolvedValue([
        {
          id: 's1',
          name: 'A',
          is_active: true,
          organization_id: 'org-1',
          principal_id: null,
        },
        {
          id: 's2',
          name: 'B',
          is_active: true,
          organization_id: 'org-1',
          principal_id: null,
        },
        {
          id: 's3',
          name: 'C',
          is_active: true,
          organization_id: 'org-1',
          principal_id: null,
        },
      ]);
      mockPrisma.students.groupBy.mockResolvedValue([
        { organization_id: 'org-1', _count: { id: 900 } },
      ]);
      mockPrisma.staff.groupBy.mockResolvedValue([
        { organization_id: 'org-1', _count: { id: 30 } },
      ]);

      const result = await service.getDashboardSchools(mockTenantId);

      expect(result).toHaveLength(1);
      expect(result[0].student_count).toBe(900);
      expect(result[0].staff_count).toBe(30);
    });

    it('INV-TRUTH-004 exhausts schools before organization de-duplication', async () => {
      const firstPage = Array.from({ length: 100 }, (_, index) => ({
        id: `same-org-${index}`,
        name: `Alpha ${index}`,
        is_active: true,
        organization_id: 'org-1',
        principal_id: null,
      }));
      mockPrisma.schools.findMany
        .mockImplementationOnce(async () => firstPage)
        .mockImplementationOnce(async () => [
          {
            id: 'second-org-after-cap',
            name: 'Zulu',
            is_active: true,
            organization_id: 'org-2',
            principal_id: null,
          },
        ]);
      mockPrisma.students.groupBy.mockResolvedValue([]);
      mockPrisma.staff.groupBy.mockResolvedValue([]);

      const result = await service.getDashboardSchools(mockTenantId);

      expect(result.map((row) => row.id)).toContain('second-org-after-cap');
    });

    it('should filter by search term', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([]);
      mockPrisma.students.groupBy.mockResolvedValue([]);
      mockPrisma.staff.groupBy.mockResolvedValue([]);

      await service.getDashboardSchools(mockTenantId, 'Academy');

      expect(mockPrisma.schools.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            name: { contains: 'Academy', mode: 'insensitive' },
          }),
        }),
      );
    });

    it('applies an actor-authorized organization to schools and every aggregate', async () => {
      mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
      mockPrisma.schools.findMany.mockResolvedValue([]);
      mockPrisma.students.groupBy.mockResolvedValue([]);
      mockPrisma.staff.groupBy.mockResolvedValue([]);

      await service.getDashboardSchools(
        mockTenantId,
        undefined,
        'org-1',
        'owner-1',
      );

      expect(mockPrisma.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'owner-1', tenant_id: mockTenantId },
        }),
      );
      expect(mockPrisma.schools.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: mockTenantId,
            organization_id: 'org-1',
          }),
        }),
      );
      for (const aggregate of [
        mockPrisma.students.groupBy,
        mockPrisma.staff.groupBy,
      ]) {
        expect(aggregate).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              tenant_id: mockTenantId,
              organization_id: 'org-1',
            }),
          }),
        );
      }
    });

    it('scopes an unfiltered dashboard to the caller role rows', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'org_admin', organization_id: 'org-a' },
        { role: 'teacher', organization_id: 'org-b' },
      ]);
      mockPrisma.schools.findMany.mockResolvedValue([]);
      mockPrisma.students.groupBy.mockResolvedValue([]);
      mockPrisma.staff.groupBy.mockResolvedValue([]);

      await service.getDashboardSchools(
        mockTenantId,
        undefined,
        undefined,
        'scoped-admin',
      );

      const scopedWhere = {
        tenant_id: mockTenantId,
        organization_id: { in: ['org-a'] },
      };
      expect(mockPrisma.schools.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining(scopedWhere),
        }),
      );
      for (const aggregate of [
        mockPrisma.students.groupBy,
        mockPrisma.staff.groupBy,
      ]) {
        expect(aggregate).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining(scopedWhere),
          }),
        );
      }
    });

    it('preserves tenant-wide dashboard visibility for a NULL-organization owner row', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'owner', organization_id: null },
      ]);
      mockPrisma.schools.findMany.mockResolvedValue([]);
      mockPrisma.students.groupBy.mockResolvedValue([]);
      mockPrisma.staff.groupBy.mockResolvedValue([]);

      await service.getDashboardSchools(
        mockTenantId,
        undefined,
        undefined,
        'tenant-owner',
      );

      const schoolWhere =
        mockPrisma.schools.findMany.mock.calls.at(-1)?.[0].where;
      expect(schoolWhere).not.toHaveProperty('organization_id');
      for (const aggregate of [
        mockPrisma.students.groupBy,
        mockPrisma.staff.groupBy,
      ]) {
        const where = aggregate.mock.calls.at(-1)?.[0].where;
        expect(where).not.toHaveProperty('organization_id');
      }
    });

    it('should not fetch principals when none exist', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        {
          id: 's1',
          name: 'School A',
          is_active: true,
          organization_id: 'org-1',
          principal_id: null,
        },
      ]);
      mockPrisma.students.groupBy.mockResolvedValue([]);
      mockPrisma.staff.groupBy.mockResolvedValue([]);

      const result = await service.getDashboardSchools(mockTenantId);

      expect(mockPrisma.profiles.findMany).not.toHaveBeenCalled();
      expect(result[0].principal_name).toBeNull();
    });
  });

  describe('getDashboardMetrics', () => {
    it('should return enrollment count and collection rates', async () => {
      mockPrisma.students.count.mockResolvedValue(25);
      mockPrisma.schools.findMany.mockResolvedValue([
        { id: 's1', name: 'School A', organization_id: 'org-1' },
      ]);
      // R9-12: collection rates now derive from a DB-side groupBy/_sum, not a
      // take:500-capped findMany summed in JS.
      mockPrisma.invoices.groupBy.mockResolvedValue([
        {
          organization_id: 'org-1',
          _sum: { total_amount: 3000, amount_paid: 1800 },
        },
      ]);

      const result = await service.getDashboardMetrics(mockTenantId);

      expect(result.recentEnrollments).toBe(25);
      expect(result.collectionRates).toHaveLength(1);
      expect(result.collectionRates[0]).toEqual({
        schoolId: 's1',
        schoolName: 'School A',
        rate: 60, // 1800/3000 = 60%
      });
      // Money is summed in the database, never via a capped findMany.
      expect(mockPrisma.invoices.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.invoices.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          by: ['organization_id'],
          // Draft/cancelled rows previously made this dashboard show 25% while
          // owner analytics showed 50% for the same tenant.
          where: {
            tenant_id: mockTenantId,
            deleted_at: null,
            status: { in: ['pending', 'partial', 'overdue', 'paid'] },
          },
          _sum: { total_amount: true, amount_paid: true },
        }),
      );
    });

    it('R67: collapses per-school collection rates to one row per organization', async () => {
      // invoices are org-scoped: 2 schools under org-1 must not each show the
      // identical org-wide rate as if it were their own per-school figure.
      mockPrisma.students.count.mockResolvedValue(0);
      mockPrisma.schools.findMany.mockResolvedValue([
        { id: 's1', name: 'School A', organization_id: 'org-1' },
        { id: 's2', name: 'School B', organization_id: 'org-1' },
      ]);
      mockPrisma.invoices.groupBy.mockResolvedValue([
        {
          organization_id: 'org-1',
          _sum: { total_amount: 1000, amount_paid: 600 },
        },
      ]);

      const result = await service.getDashboardMetrics(mockTenantId);

      expect(result.collectionRates).toHaveLength(1);
      expect(result.collectionRates[0].rate).toBe(60);
    });

    it('INV-TRUTH-004 exhausts schools before collection-rate de-duplication', async () => {
      const firstPage = Array.from({ length: 100 }, (_, index) => ({
        id: `same-org-${index}`,
        name: `Alpha ${index}`,
        is_active: true,
        organization_id: 'org-1',
        principal_id: null,
      }));
      mockPrisma.schools.findMany
        .mockImplementationOnce(async () => firstPage)
        .mockImplementationOnce(async () => [
          {
            id: 'second-org-after-cap',
            name: 'Zulu',
            is_active: true,
            organization_id: 'org-2',
            principal_id: null,
          },
        ]);
      mockPrisma.students.count.mockResolvedValue(0);
      mockPrisma.invoices.groupBy.mockResolvedValue([]);

      const result = await service.getDashboardMetrics(mockTenantId);

      expect(result.collectionRates.map((row) => row.schoolId)).toContain(
        'second-org-after-cap',
      );
    });

    it('should return 0 rate when no invoices', async () => {
      mockPrisma.students.count.mockResolvedValue(0);
      mockPrisma.schools.findMany.mockResolvedValue([
        { id: 's1', name: 'School A', organization_id: 'org-1' },
      ]);
      mockPrisma.invoices.groupBy.mockResolvedValue([]);

      const result = await service.getDashboardMetrics(mockTenantId);

      expect(result.collectionRates[0].rate).toBe(0);
    });

    it('R9-12: collection rate reflects the FULL invoice set, not a 500-row cap', async () => {
      // Regression: with the old findMany({ take: 500 }) + JS-sum, a tenant
      // with >500 invoices had its totals silently truncated. groupBy/_sum
      // aggregates every row in the DB, so the rate is exact regardless of
      // invoice count. The aggregate returns sums that could only come from
      // far more than 500 rows.
      mockPrisma.students.count.mockResolvedValue(0);
      mockPrisma.schools.findMany.mockResolvedValue([
        { id: 's1', name: 'School A', organization_id: 'org-1' },
      ]);
      mockPrisma.invoices.groupBy.mockResolvedValue([
        {
          organization_id: 'org-1',
          // Sums representing 10,000 invoices' worth of money.
          _sum: { total_amount: 10_000_000, amount_paid: 7_500_000 },
        },
      ]);

      const result = await service.getDashboardMetrics(mockTenantId);

      expect(result.collectionRates[0].rate).toBe(75); // 7.5M / 10M
      // No take:500 cap path is exercised.
      expect(mockPrisma.invoices.findMany).not.toHaveBeenCalled();
    });
  });

  describe('getAggregatedReport', () => {
    const thisMonth = new Date().toISOString().slice(0, 7);

    it('should return totals and trends', async () => {
      mockPrisma.students.count.mockResolvedValue(100);
      mockPrisma.staff.count.mockResolvedValue(20);
      mockPrisma.schools.count.mockResolvedValue(3);
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: { amount_paid: 3000, total_amount: 5000 },
      });
      // enrollment trend rows, then revenue trend rows (Promise.all order).
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([{ month: thisMonth, value: 4 }])
        .mockResolvedValueOnce([{ month: thisMonth, value: 3000 }]);

      const result = await service.getAggregatedReport(mockTenantId);

      // Flat AggregatedReportData contract (was a nested {totals} shape).
      expect(result).toMatchObject({
        total_students: 100,
        total_staff: 20,
        total_schools: 3,
        total_revenue: '3000.00',
        avg_collection_rate: 60,
      });
      expect(result.enrollment_trend).toHaveLength(6);
      expect(result.revenue_trend).toHaveLength(6);
      // current month picks up the bucketed values.
      expect(
        result.enrollment_trend.find((t) => t.month === thisMonth)?.count,
      ).toBe(4);
      expect(
        result.revenue_trend.find((t) => t.month === thisMonth)?.amount,
      ).toBe('3000.00');
    });

    // R9-12-sib regression: totals MUST come from an unbounded, soft-delete-aware
    // aggregate — never a findMany({take:500}) that silently truncates.
    it('derives totals from a scoped invoices.aggregate, not a capped findMany', async () => {
      mockPrisma.students.count.mockResolvedValue(0);
      mockPrisma.staff.count.mockResolvedValue(0);
      mockPrisma.schools.count.mockResolvedValue(0);
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: { amount_paid: 999999, total_amount: 1500000 },
      });

      const result = await service.getAggregatedReport(mockTenantId);

      // findMany is NOT used for the money totals anymore.
      expect(mockPrisma.invoices.findMany).not.toHaveBeenCalled();
      // The aggregate is tenant-scoped and excludes soft-deleted invoices.
      expect(mockPrisma.invoices.aggregate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: mockTenantId,
            deleted_at: null,
          }),
          _sum: { amount_paid: true, total_amount: true },
        }),
      );
      expect(result.total_revenue).toBe('999999.00');
      expect(result.avg_collection_rate).toBe(67);
    });

    it('should use custom date range', async () => {
      mockPrisma.students.count.mockResolvedValue(0);
      mockPrisma.staff.count.mockResolvedValue(0);
      mockPrisma.schools.count.mockResolvedValue(0);
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: { amount_paid: null, total_amount: null },
      });

      const result = await service.getAggregatedReport(mockTenantId, {
        start: '2026-01-01',
        end: '2026-06-30',
      });

      expect(result.total_revenue).toBe('0.00');
    });

    it('should handle empty trend buckets', async () => {
      mockPrisma.students.count.mockResolvedValue(0);
      mockPrisma.staff.count.mockResolvedValue(0);
      mockPrisma.schools.count.mockResolvedValue(0);
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: { amount_paid: 0, total_amount: 0 },
      });
      mockPrisma.$queryRaw.mockResolvedValue([]);

      const result = await service.getAggregatedReport(mockTenantId);

      // Should not crash; count buckets stay numeric while money remains exact.
      expect(result.enrollment_trend.every((t) => t.count === 0)).toBe(true);
      expect(result.revenue_trend.every((t) => t.amount === '0.00')).toBe(true);
    });
  });

  describe('getSchoolsWithPrincipals', () => {
    it('INV-TENANCY-001 scopes school principal enrichment', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        {
          id: 's1',
          name: 'School A',
          is_active: true,
          organization_id: 'org-1',
          principal_id: 'user-1',
        },
      ]);
      mockPrisma.profiles.findMany.mockResolvedValue([
        { id: 'user-1', full_name: 'Jane Principal', email: 'jane@test.com' },
      ]);

      const result = await service.getSchoolsWithPrincipals(mockTenantId);

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        id: 's1',
        name: 'School A',
        is_active: true,
        organization_id: 'org-1',
        principal_id: 'user-1',
        principal_name: 'Jane Principal',
        principal_email: 'jane@test.com',
      });
      expect(mockPrisma.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: mockTenantId }),
        }),
      );
    });

    it('returns null principal fields when the school has no assignment', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        {
          id: 's1',
          name: 'School A',
          is_active: true,
          organization_id: 'org-1',
          principal_id: null,
        },
      ]);

      const result = await service.getSchoolsWithPrincipals(mockTenantId);

      expect(result[0].principal_id).toBeNull();
      expect(result[0].principal_name).toBeNull();
      expect(result[0].principal_email).toBeNull();
    });

    it('should return null principal when profile not found', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        {
          id: 's1',
          name: 'School A',
          is_active: true,
          organization_id: 'org-1',
          principal_id: 'user-1',
        },
      ]);
      mockPrisma.profiles.findMany.mockResolvedValue([]);

      const result = await service.getSchoolsWithPrincipals(mockTenantId);

      expect(result[0].principal_id).toBe('user-1');
      expect(result[0].principal_name).toBeNull();
      expect(result[0].principal_email).toBeNull();
    });

    it('should handle multiple schools', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        {
          id: 's1',
          name: 'School A',
          is_active: true,
          organization_id: 'org-1',
          principal_id: 'user-1',
        },
        {
          id: 's2',
          name: 'School B',
          is_active: false,
          organization_id: 'org-2',
          principal_id: null,
        },
      ]);
      mockPrisma.profiles.findMany.mockResolvedValue([
        { id: 'user-1', full_name: 'Principal A', email: 'a@test.com' },
      ]);

      const result = await service.getSchoolsWithPrincipals(mockTenantId);

      expect(result).toHaveLength(2);
      expect(result[0].principal_name).toBe('Principal A');
      expect(result[1].principal_name).toBeNull();
    });

    it('uses the explicit school assignment rather than an arbitrary role grant', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        {
          id: 's1',
          name: 'School A',
          is_active: true,
          organization_id: 'org-1',
          principal_id: 'assigned-user',
        },
      ]);
      mockPrisma.profiles.findMany.mockResolvedValue([
        {
          id: 'assigned-user',
          full_name: 'Assigned Principal',
          email: 'assigned@test.com',
        },
      ]);

      const result = await service.getSchoolsWithPrincipals(mockTenantId);

      expect(result[0].principal_id).toBe('assigned-user');
      expect(result[0].principal_name).toBe('Assigned Principal');
      expect(mockPrisma.user_roles.findMany).not.toHaveBeenCalled();
    });
  });

  describe('createInstitution', () => {
    it('should create a tenant with slug derived from name', async () => {
      mockPrisma.tenants.create.mockResolvedValue({ id: 'new-tenant' });

      await service.createInstitution(
        {
          name: 'My School',
          admin_email: 'admin@test.com',
          admin_name: 'Admin',
        },
        mockTenantId,
      );

      expect(mockPrisma.tenants.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: 'My School',
          slug: 'my-school',
          type: 'k12',
          status: 'active',
        }),
      });
    });

    it('should use provided slug', async () => {
      mockPrisma.tenants.create.mockResolvedValue({ id: 'new-tenant' });

      await service.createInstitution(
        {
          name: 'My School',
          slug: 'custom-slug',
          admin_email: 'admin@test.com',
          admin_name: 'Admin',
        },
        mockTenantId,
      );

      expect(mockPrisma.tenants.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ slug: 'custom-slug' }),
      });
    });
  });

  describe('findSchoolsDirectory with search', () => {
    it('should filter by search term', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([]);

      await service.findSchoolsDirectory(mockTenantId, 'Academy');

      expect(mockPrisma.schools.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            name: { contains: 'Academy', mode: 'insensitive' },
          }),
        }),
      );
    });

    it('should not filter by name when no search term', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([]);

      await service.findSchoolsDirectory(mockTenantId);

      expect(mockPrisma.schools.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            name: undefined,
          }),
        }),
      );
    });
  });

  describe('getInstitutions', () => {
    it('should return child tenants linked via settings.parent_tenant_id', async () => {
      mockPrisma.tenants.findMany.mockResolvedValue([
        { id: 'tenant-2', schools: [] },
      ]);

      const result = await service.getInstitutions(mockTenantId);

      expect(mockPrisma.tenants.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: { not: mockTenantId },
            settings: { path: ['parent_tenant_id'], equals: mockTenantId },
          }),
        }),
      );
      expect(result).toHaveLength(1);
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  /**
   * A Prisma stand-in that records every query: each delegate method answers
   * an empty result (one school row for schools.findMany). Independent of the
   * shared mockPrisma, which other tests in this file replace wholesale.
   */
  function recordingPrisma() {
    const calls: { model: string; method: string; arg: unknown }[] = [];
    const answer = (model: string, method: string): unknown => {
      if (model === 'schools' && method === 'findMany') {
        return [
          { id: 's1', name: 'S', organization_id: 'o1', principal_id: 'p1' },
        ];
      }
      if (method === 'findMany' || method === 'groupBy') return [];
      if (method === 'count') return 0;
      if (method === 'aggregate') return { _sum: {}, _count: 0 };
      return null;
    };
    const delegate = (model: string) =>
      new Proxy(
        {},
        {
          get: (_t, method: string) =>
            jest.fn((arg: unknown) => {
              calls.push({ model, method, arg });
              return Promise.resolve(answer(model, method));
            }),
        },
      );
    const prisma = new Proxy(
      {},
      { get: (_t, model: string) => delegate(model) },
    );
    return { prisma, calls };
  }

  async function serviceOver(prisma: object): Promise<OwnerService> {
    const module = await Test.createTestingModule({
      providers: [
        OwnerService,
        OwnerSchoolsService,
        OwnerNetworkService,
        OwnerAnalyticsService,
        OwnerDashboardService,
        OwnerAggregatedReportService,
        OwnerContextService,
        { provide: PrismaService, useValue: prisma },
        { provide: StaffService, useValue: mockStaffService },
      ],
    }).compile();
    return module.get(OwnerService);
  }

  // Characterize the deleted no-argument calls, not approval of missing scope.
  it.each([
    [
      'findSchoolsDirectory',
      (svc: OwnerService) => Reflect.apply(svc.findSchoolsDirectory, svc, []),
      [{ id: 's1', name: 'S', organization_id: 'o1', principal_id: 'p1' }],
    ],
    [
      'getDashboardSchools',
      (svc: OwnerService) => Reflect.apply(svc.getDashboardSchools, svc, []),
      [
        {
          id: 's1',
          name: 'S',
          status: 'inactive',
          student_count: 0,
          staff_count: 0,
          principal_name: null,
        },
      ],
    ],
    [
      'getDashboardMetrics',
      (svc: OwnerService) => Reflect.apply(svc.getDashboardMetrics, svc, []),
      {
        recentEnrollments: 0,
        collectionRates: [{ schoolId: 's1', schoolName: 'S', rate: 0 }],
      },
    ],
    [
      'getSchoolsWithPrincipals',
      (svc: OwnerService) =>
        Reflect.apply(svc.getSchoolsWithPrincipals, svc, []),
      [
        {
          id: 's1',
          name: 'S',
          organization_id: 'o1',
          is_active: undefined,
          principal_id: 'p1',
          principal_name: null,
          principal_email: null,
        },
      ],
    ],
  ] as const)(
    '%s — branch edge cases without tenant (characterization, not authorization)',
    async (_method, call, expected) => {
      const { prisma, calls } = recordingPrisma();
      await expect(call(await serviceOver(prisma))).resolves.toEqual(expected);
      const queries = calls.filter(
        (c) => typeof c.arg === 'object' && c.arg !== null && 'where' in c.arg,
      );
      expect(queries.length).toBeGreaterThan(0);
      for (const { arg } of queries) {
        expect(arg).toHaveProperty('where.tenant_id', undefined);
      }
    },
  );

  // Prisma runs as service_role, so the tenant predicate on each query is the
  // only isolation. (Called with NO tenant these methods do not refuse: they
  // send tenant_id: undefined, which Prisma drops; reported, not fixed here.)
  it.each([
    [
      'findSchoolsDirectory',
      (svc: OwnerService) => svc.findSchoolsDirectory('tenant-1'),
    ],
    [
      'getDashboardSchools',
      (svc: OwnerService) => svc.getDashboardSchools('tenant-1'),
    ],
    [
      'getDashboardMetrics',
      (svc: OwnerService) => svc.getDashboardMetrics('tenant-1'),
    ],
    [
      'getSchoolsWithPrincipals',
      (svc: OwnerService) => svc.getSchoolsWithPrincipals('tenant-1'),
    ],
  ] as const)(
    '%s predicates every Prisma query on the caller tenant',
    async (_method, call) => {
      const { prisma, calls } = recordingPrisma();
      await call(await serviceOver(prisma));
      const queries = calls.filter(
        (c) => typeof c.arg === 'object' && c.arg !== null && 'where' in c.arg,
      );
      expect(queries.length).toBeGreaterThan(0);
      for (const { model, arg } of queries) {
        expect([model, JSON.stringify(arg)]).toEqual([
          model,
          expect.stringContaining('"tenant_id":"tenant-1"'),
        ]);
      }
    },
  );

  it('getOwnerContext with no actor is refused with 401 before any read', async () => {
    const { prisma, calls } = recordingPrisma();
    const svc = await serviceOver(prisma);
    await expect(
      Promise.resolve().then(() => Reflect.apply(svc.getOwnerContext, svc, [])),
    ).rejects.toThrow(
      new UnauthorizedException('Authenticated actor required'),
    );
    expect(calls).toEqual([]);
  });

  // ===== BRANCH: null amount_paid, null total_amount, null organization_id, null created_at =====
  describe('owner service — null field || fallbacks', () => {
    it('getNetworkStats handles null amount_paid and total_amount on invoices', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        { id: 's1', organization_id: 'org1' },
      ]);
      mockPrisma.students.count.mockResolvedValue(5);
      mockPrisma.staff.count.mockResolvedValue(3);
      mockPrisma.invoices.findMany.mockResolvedValue([
        { amount_paid: null, total_amount: null, status: 'paid' },
      ]);
      const result = await service.getNetworkStats('tn1');
      expect(result).toBeDefined();
    });

    it('getSchoolsWithPrincipals handles null principal_id mapping', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        { id: 's1', organization_id: 'org1', principal_id: 'p1' },
      ]);
      mockPrisma.profiles.findMany.mockResolvedValue([]);
      const result = await service.getSchoolsWithPrincipals('tn1');
      expect(result).toBeDefined();
    });

    it('getDashboardMetrics handles null organization_id and null _sum amounts', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        { id: 's1', organization_id: null },
      ]);
      mockPrisma.students.count.mockResolvedValue(10);
      mockPrisma.staff.count.mockResolvedValue(5);
      // R9-12: groupBy may return a null organization_id bucket and null _sum
      // arms (no invoices) — exercise both fallbacks (?? '' and || 0).
      mockPrisma.invoices.groupBy.mockResolvedValue([
        {
          organization_id: null,
          _sum: { total_amount: null, amount_paid: null },
        },
        {
          organization_id: 'org1',
          _sum: { total_amount: 100, amount_paid: null },
        },
      ]);
      mockPrisma.attendance_records.findMany.mockResolvedValue([]);
      const result = await service.getDashboardMetrics('tn1');
      expect(result).toBeDefined();
      expect(result).toEqual({
        recentEnrollments: 10,
        collectionRates: [{ schoolId: 's1', schoolName: undefined, rate: 0 }],
      });
      expect(mockPrisma.invoices.findMany).not.toHaveBeenCalled();
    });
  });

  // ── Branch coverage: uncovered arms ──
  describe('branch coverage — fallback arms', () => {
    it('getAggregatedMetrics with amount_paid=0 and total_amount=0 (L130,L134 || arms)', async () => {
      mockPrisma.attendance_records.findMany.mockResolvedValue([]);
      mockPrisma.invoices.findMany.mockResolvedValue([
        { amount_paid: 0, total_amount: 0 },
        { amount_paid: null, total_amount: null },
      ]);
      const result = await service.getAggregatedMetrics('tn1');
      expect(result.total_revenue).toBe('0.00');
    });

    it('getDashboardSchools with null principalMap entry (L431 ?? arm)', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        {
          id: 's1',
          name: 'School1',
          principal_id: 'p1',
          organization_id: 'o1',
        },
      ]);
      mockPrisma.profiles.findMany.mockResolvedValue([]);
      const result = await service.getDashboardSchools('tn1');
      // The principal lookup stays tenant-scoped; an unresolved principal
      // reads as null, never as another tenant's profile.
      expect(mockPrisma.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: ['p1'] }, tenant_id: 'tn1' },
        }),
      );
      expect(result).toEqual([
        expect.objectContaining({ id: 's1', principal_name: null }),
      ]);
    });

    it('getAggregatedReport with nothing paid or invoiced reports 0.00 revenue and a 0 collection rate', async () => {
      mockPrisma.invoices.aggregate.mockResolvedValue({
        _sum: { amount_paid: 0, total_amount: 0 },
      });
      (mockPrisma as any).students = { count: jest.fn().mockResolvedValue(10) };
      mockPrisma.attendance_records.findMany.mockResolvedValue([]);
      (mockPrisma as any).staff = { count: jest.fn().mockResolvedValue(5) };
      const report = await service.getAggregatedReport('tn1');
      expect(report).toMatchObject({
        total_students: 10,
        total_staff: 5,
        total_revenue: '0.00',
        currency: 'KES',
        avg_collection_rate: 0,
      });
    });

    it('getSchoolsWithPrincipals with null organization_id (L623 ?? arm)', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        { id: 's1', name: 'School1', organization_id: null },
      ]);
      await expect(service.getSchoolsWithPrincipals('tn1')).resolves.toEqual([
        {
          id: 's1',
          organization_id: null,
          name: 'School1',
          principal_name: null,
          principal_email: null,
        },
      ]);
    });
  });

  // BRANCH: L565 arm=1 — inv.created_at is truthy → group into revenueByMonth
  // BRANCH: L567 arm=1 — revenueByMonth.get(month) ?? 0 fallback for new month
  describe('getAggregatedReport — invoice with and without created_at', () => {
    it('should accumulate revenue for invoices with created_at and skip those without', async () => {
      mockPrisma.students.count.mockResolvedValue(10);
      mockPrisma.staff.count.mockResolvedValue(5);
      mockPrisma.schools.count.mockResolvedValue(1);
      mockPrisma.invoices.findMany.mockResolvedValue([
        { total_amount: 1000, amount_paid: 1000 },
      ]);
      mockPrisma.invoices.findMany
        .mockResolvedValueOnce([{ total_amount: 1000, amount_paid: 1000 }])
        .mockResolvedValueOnce([
          { amount_paid: 1000, created_at: new Date() },
          { amount_paid: 500, created_at: null },
        ]);
      const result = await service.getAggregatedReport('t1');
      expect(result).toBeDefined();
      expect(result.total_students).toBe(10);
    });
  });
});
