import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { OwnerSchoolsService } from './owner-schools.service';
import { PrismaService } from '../prisma/prisma.service';
import { StaffService } from '../staff/staff.service';

describe('OwnerSchoolsService', () => {
  let service: OwnerSchoolsService;
  const mockPrisma = {
    schools: { create: jest.fn(), findFirst: jest.fn() },
    // Queried by assertOrganizationInTenant to confirm the path-param org is
    // in the caller's tenant before the BYPASSRLS write.
    organizations: { findFirst: jest.fn() },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'owner', organization_id: null }]),
    },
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
    it('creates the school once the organization is in-tenant', async () => {
      mockPrisma.organizations.findFirst.mockResolvedValue({ id: mockOrgId });
      mockPrisma.schools.create.mockResolvedValue({ id: 'school-1' });

      const result = await service.createSchool(
        mockOrgId,
        mockTenantId,
        { name: 'New School' },
        'owner-1',
      );

      expect(mockPrisma.organizations.findFirst).toHaveBeenCalledWith({
        where: { id: mockOrgId, tenant_id: mockTenantId },
        select: { id: true },
      });
      expect(mockPrisma.schools.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: 'New School',
          organization_id: mockOrgId,
          tenant_id: mockTenantId,
          is_active: true,
        }),
      });
      expect(result).toEqual({ id: 'school-1' });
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
        ),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(mockPrisma.schools.create).not.toHaveBeenCalled();
    });
  });

  describe('invitePrincipal', () => {
    it('provisions the principal through the canonical staff transaction', async () => {
      mockPrisma.schools.findFirst.mockResolvedValue({
        id: 'school-1',
        organization_id: mockOrgId,
      });
      mockStaffService.create.mockResolvedValue({ id: 'staff-1' });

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
        invited: 'principal@school.edu',
        staffId: 'staff-1',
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
