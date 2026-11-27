import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { OwnerSchoolsService } from './owner-schools.service';
import { PrismaService } from '../prisma/prisma.service';
import { StaffService } from '../staff/staff.service';

describe('OwnerSchoolsService', () => {
  let service: OwnerSchoolsService;
  const mockPrisma = {
    schools: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    country_presets: { findUnique: jest.fn() },
    // Queried by assertOrganizationInTenant to confirm the path-param org is
    // in the caller's tenant before the BYPASSRLS write.
    organizations: {
      create: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'owner', organization_id: null }]),
    },
    $transaction: jest.fn((work: (tx: typeof mockPrisma) => unknown) =>
      work(mockPrisma),
    ),
  };
  const mockStaffService = { create: jest.fn() };

  const mockTenantId = 'tenant-uuid-1';
  const mockOrgId = 'org-uuid-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OwnerSchoolsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: StaffService, useValue: mockStaffService },
      ],
    }).compile();
    service = module.get<OwnerSchoolsService>(OwnerSchoolsService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createSchool', () => {
    it('atomically creates a leaf authorization scope and its school profile', async () => {
      mockPrisma.organizations.findFirst
        .mockResolvedValueOnce({ id: mockOrgId })
        .mockResolvedValueOnce({
          id: mockOrgId,
          type: 'group',
          parent_organization_id: null,
        });
      mockPrisma.country_presets.findUnique.mockResolvedValue({ id: 'KE' });
      mockPrisma.organizations.create.mockResolvedValue({
        id: 'leaf-org-1',
      });
      mockPrisma.schools.create.mockResolvedValue({
        id: 'school-1',
        organization_id: 'leaf-org-1',
      });

      const result = await service.createSchool(
        mockOrgId,
        mockTenantId,
        {
          name: 'New School',
          country: 'KE',
          city: 'Nairobi',
          level: 'secondary',
        },
        'owner-1',
        'operation-123456',
      );

      expect(mockPrisma.organizations.findFirst).toHaveBeenNthCalledWith(1, {
        where: { id: mockOrgId, tenant_id: mockTenantId },
        select: { id: true },
      });
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrisma.organizations.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: mockTenantId,
          parent_organization_id: mockOrgId,
          name: 'New School',
          type: 'school',
          is_active: true,
        }),
        select: { id: true },
      });
      expect(mockPrisma.schools.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: 'New School',
          organization_id: 'leaf-org-1',
          tenant_id: mockTenantId,
          is_active: true,
          country: 'KE',
          city: 'Nairobi',
          level: 'secondary',
        }),
      });
      expect(result).toEqual({
        id: 'school-1',
        organization_id: 'leaf-org-1',
      });
    });

    it('does not leave a leaf scope when school-profile creation fails', async () => {
      mockPrisma.organizations.findFirst
        .mockResolvedValueOnce({ id: mockOrgId })
        .mockResolvedValueOnce({
          id: mockOrgId,
          type: 'group',
          parent_organization_id: null,
        });
      mockPrisma.organizations.create.mockResolvedValue({ id: 'leaf-org-1' });
      mockPrisma.schools.create.mockRejectedValue(new Error('profile failed'));

      await expect(
        service.createSchool(
          mockOrgId,
          mockTenantId,
          { name: 'Atomic School' },
          'owner-1',
          'operation-123456',
        ),
      ).rejects.toThrow('profile failed');
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      expect(mockPrisma.organizations.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.schools.create).toHaveBeenCalledTimes(1);
    });

    it('rejects a country absent from the backend catalog', async () => {
      mockPrisma.organizations.findFirst.mockResolvedValue({ id: mockOrgId });
      mockPrisma.country_presets.findUnique.mockResolvedValue(null);

      await expect(
        service.createSchool(
          mockOrgId,
          mockTenantId,
          { name: 'Unknown Country School', country: 'ZZ' },
          'owner-1',
          'operation-123456',
        ),
      ).rejects.toThrow('Country preset not found');
      expect(mockPrisma.schools.create).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant organization_id and does NOT create', async () => {
      // org belongs to another tenant -> guard findFirst returns null
      mockPrisma.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.createSchool(
          'foreign-org',
          mockTenantId,
          { name: 'Evil' },
          'owner-1',
          'operation-123456',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(mockPrisma.schools.create).not.toHaveBeenCalled();
    });

    it('returns the exact concurrent winner for the same operation and content', async () => {
      mockPrisma.organizations.findFirst
        .mockResolvedValueOnce({ id: mockOrgId })
        .mockResolvedValueOnce({
          id: mockOrgId,
          type: 'group',
          parent_organization_id: null,
        });
      mockPrisma.organizations.create.mockRejectedValueOnce({ code: 'P2002' });
      mockPrisma.schools.findFirst.mockResolvedValueOnce({
        id: 'school-winner',
        name: 'Concurrent School',
        address: null,
        phone: null,
        email: null,
        type: 'k12',
        level: null,
        city: null,
        country: null,
      });

      await expect(
        service.createSchool(
          mockOrgId,
          mockTenantId,
          { name: 'Concurrent School' },
          'owner-1',
          'operation-123456',
        ),
      ).resolves.toEqual(expect.objectContaining({ id: 'school-winner' }));
    });

    it('rejects an operation key already bound to different school content', async () => {
      mockPrisma.organizations.findFirst
        .mockResolvedValueOnce({ id: mockOrgId })
        .mockResolvedValueOnce({
          id: mockOrgId,
          type: 'group',
          parent_organization_id: null,
        });
      mockPrisma.organizations.create.mockRejectedValueOnce({ code: 'P2002' });
      mockPrisma.schools.findFirst.mockResolvedValueOnce({
        id: 'school-winner',
        name: 'Original School',
        address: null,
        phone: null,
        email: null,
        type: 'k12',
        level: null,
        city: null,
        country: null,
      });

      await expect(
        service.createSchool(
          mockOrgId,
          mockTenantId,
          { name: 'Different School' },
          'owner-1',
          'operation-123456',
        ),
      ).rejects.toThrow('already bound to different data');
    });
  });

  describe('findSchoolProvisioning', () => {
    it('recovers only when the operation identity matches the exact request', async () => {
      mockPrisma.organizations.findFirst.mockResolvedValueOnce({
        id: mockOrgId,
      });
      mockPrisma.schools.findFirst.mockResolvedValueOnce({
        id: 'school-1',
        name: 'Recovered School',
        address: null,
        phone: null,
        email: null,
        type: 'k12',
        level: null,
        city: null,
        country: null,
      });

      await expect(
        service.findSchoolProvisioning(
          mockOrgId,
          mockTenantId,
          'owner-1',
          'operation-123456',
          { name: 'Recovered School' },
        ),
      ).resolves.toEqual({ status: 'completed', school_id: 'school-1' });
    });

    it('refuses to reconcile the same key to different request content', async () => {
      mockPrisma.organizations.findFirst.mockResolvedValueOnce({
        id: mockOrgId,
      });
      mockPrisma.schools.findFirst.mockResolvedValueOnce({
        id: 'school-1',
        name: 'Original School',
        address: null,
        phone: null,
        email: null,
        type: 'k12',
        level: null,
        city: null,
        country: null,
      });

      await expect(
        service.findSchoolProvisioning(
          mockOrgId,
          mockTenantId,
          'owner-1',
          'operation-123456',
          { name: 'Different School' },
        ),
      ).rejects.toThrow('bound to different request content');
    });
  });

  describe('findOrganizationSchools', () => {
    it('traverses a group root to only its direct school leaves', async () => {
      mockPrisma.organizations.findFirst.mockResolvedValue({
        id: mockOrgId,
        type: 'group',
      });
      mockPrisma.schools.findMany.mockResolvedValue([]);

      await service.findOrganizationSchools(mockOrgId, mockTenantId);

      expect(mockPrisma.schools.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: mockTenantId,
          organizations: {
            is: {
              tenant_id: mockTenantId,
              parent_organization_id: mockOrgId,
              type: 'school',
            },
          },
        },
        orderBy: { name: 'asc' },
        take: 100,
      });
    });
  });

  describe('invitePrincipal', () => {
    it('provisions the principal through the canonical staff transaction', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue({
        id: 'school-1',
        organization_id: mockOrgId,
      });
      mockStaffService.create.mockResolvedValue({
        id: 'staff-1',
        user_id: 'principal-user-1',
      });
      mockPrisma.schools.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        service.invitePrincipal(
          'school-1',
          'principal@school.edu',
          'Jane Principal',
          'owner-1',
          mockTenantId,
        ),
      ).resolves.toEqual({
        success: true,
        schoolId: 'school-1',
        principalId: 'principal-user-1',
        staffId: 'staff-1',
        invitationStatus: 'completed',
      });
      expect(mockPrisma.schools.findFirst).toHaveBeenCalledWith({
        where: { id: 'school-1', tenant_id: mockTenantId },
        select: { id: true, organization_id: true },
      });
      expect(mockStaffService.create).toHaveBeenCalledWith(
        {
          fullName: 'Jane Principal',
          email: 'principal@school.edu',
          hireDate: expect.any(String),
          designation: 'Principal',
          role: 'principal',
          organizationId: mockOrgId,
        },
        'owner-1',
        mockTenantId,
        undefined,
        // SEC-F5-REV: invite-principal is @Roles(OWNER); only OWNER rows authorize.
        ['owner'],
      );
      expect(mockPrisma.schools.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'school-1',
          tenant_id: mockTenantId,
          organization_id: mockOrgId,
        },
        data: { principal_id: 'principal-user-1' },
      });
    });

    it('reports ambiguous invitation delivery as pending reconciliation', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue({
        id: 'school-1',
        organization_id: mockOrgId,
      });
      mockStaffService.create.mockResolvedValue({
        id: 'staff-1',
        user_id: 'principal-user-1',
        provisioning_status: 'pending_reconciliation',
        reconciliation_id: 'reconcile-1',
      });
      mockPrisma.schools.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        service.invitePrincipal(
          'school-1',
          'principal@school.edu',
          'Jane Principal',
          'owner-1',
          mockTenantId,
        ),
      ).resolves.toEqual(
        expect.objectContaining({
          success: false,
          invitationStatus: 'pending_reconciliation',
          reconciliationId: 'reconcile-1',
        }),
      );
    });

    it('fails before provisioning when the school has no organization', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue({
        id: 'school-1',
        organization_id: null,
      });

      await expect(
        service.invitePrincipal(
          'school-1',
          'principal@school.edu',
          'Jane Principal',
          'owner-1',
          mockTenantId,
        ),
      ).rejects.toThrow('School has no organization defined');
      expect(mockStaffService.create).not.toHaveBeenCalled();
    });

    it('does not provision for a foreign-tenant school', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue(null);

      await expect(
        service.invitePrincipal(
          'foreign-school',
          'principal@school.edu',
          'Jane Principal',
          'owner-1',
          mockTenantId,
        ),
      ).rejects.toThrow('School not found');
      expect(mockStaffService.create).not.toHaveBeenCalled();
    });
  });
});
