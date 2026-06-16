import { Test, TestingModule } from '@nestjs/testing';
import { OwnerNetworkService } from './owner-network.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OwnerNetworkService', () => {
  let service: OwnerNetworkService;
  const mockPrisma = {
    schools: { count: jest.fn() },
    students: { count: jest.fn() },
    staff: { count: jest.fn() },
    tenant_subscription: { findFirst: jest.fn() },
    organizations: { findMany: jest.fn() },
    tenants: { findMany: jest.fn(), create: jest.fn() },
  };

  const mockTenantId = 'tenant-uuid-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OwnerNetworkService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<OwnerNetworkService>(OwnerNetworkService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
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

    it('should scope counts to tenant with active/permanent filters', async () => {
      mockPrisma.schools.count.mockResolvedValue(0);
      mockPrisma.students.count.mockResolvedValue(0);
      mockPrisma.staff.count.mockResolvedValue(0);

      await service.getNetworkStats(mockTenantId);

      expect(mockPrisma.schools.count).toHaveBeenCalledWith({
        where: { tenant_id: mockTenantId },
      });
      expect(mockPrisma.students.count).toHaveBeenCalledWith({
        where: {
          tenant_id: mockTenantId,
          deleted_at: null,
          current_status: 'active',
        },
      });
      expect(mockPrisma.staff.count).toHaveBeenCalledWith({
        where: {
          tenant_id: mockTenantId,
          deleted_at: null,
          employment_status: 'permanent',
        },
      });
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

  describe('getInstitutions', () => {
    it('should return tenants linked through organizations', async () => {
      mockPrisma.organizations.findMany.mockResolvedValue([
        { id: 'org-1' },
        { id: 'org-2' },
      ]);
      mockPrisma.tenants.findMany.mockResolvedValue([
        { id: 'tenant-2', schools: [] },
      ]);

      const result = await service.getInstitutions(mockTenantId);

      expect(mockPrisma.tenants.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: { not: mockTenantId },
            organizations: { some: { id: { in: ['org-1', 'org-2'] } } },
          }),
        }),
      );
      expect(result).toHaveLength(1);
    });

    it('should return empty when no organizations exist', async () => {
      mockPrisma.organizations.findMany.mockResolvedValue([]);
      mockPrisma.tenants.findMany.mockResolvedValue([]);

      const result = await service.getInstitutions(mockTenantId);

      expect(mockPrisma.tenants.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            organizations: { some: { id: { in: [] } } },
          }),
        }),
      );
      expect(result).toEqual([]);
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
          country_code: 'KE',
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
});
