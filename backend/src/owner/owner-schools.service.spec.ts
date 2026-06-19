import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { OwnerSchoolsService } from './owner-schools.service';
import { PrismaService } from '../prisma/prisma.service';
import { OnboardingService } from '../onboarding/onboarding.service';

describe('OwnerSchoolsService', () => {
  let service: OwnerSchoolsService;
  const mockPrisma = {
    schools: { create: jest.fn() },
    // Queried by assertOrganizationInTenant to confirm the path-param org is
    // in the caller's tenant before the BYPASSRLS write.
    organizations: { findFirst: jest.fn() },
  };
  const mockOnboarding = { createInvitation: jest.fn() };

  const mockTenantId = 'tenant-uuid-1';
  const mockOrgId = 'org-uuid-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OwnerSchoolsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: OnboardingService, useValue: mockOnboarding },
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

      const result = await service.createSchool(mockOrgId, mockTenantId, {
        name: 'New School',
      });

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
        service.createSchool('foreign-org', mockTenantId, { name: 'Evil' }),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(mockPrisma.schools.create).not.toHaveBeenCalled();
    });
  });
});
