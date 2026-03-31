import { Test, TestingModule } from '@nestjs/testing';
import { OwnerService } from './owner.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OwnerService', () => {
  let service: OwnerService;
  const mockPrisma = {
    organizations: { findMany: jest.fn(), findFirst: jest.fn(), findUnique: jest.fn() },
    tenants: { findMany: jest.fn(), findFirst: jest.fn(), findUnique: jest.fn(), count: jest.fn() },
    students: { count: jest.fn().mockResolvedValue(0) },
    staff: { count: jest.fn().mockResolvedValue(0) },
    schools: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
    invoices: { findMany: jest.fn(), aggregate: jest.fn() },
    user_roles: { findFirst: jest.fn() },
    profiles: { findUnique: jest.fn(), findMany: jest.fn() },
  };

  const mockTenantId = 'tenant-uuid-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [OwnerService, { provide: PrismaService, useValue: mockPrisma }],
    }).compile();
    service = module.get<OwnerService>(OwnerService);
    jest.clearAllMocks();
  });

  it('should be defined', () => { expect(service).toBeDefined(); });

  it('findOrganizations scopes to tenant', async () => {
    mockPrisma.organizations.findMany.mockResolvedValue([]);
    await service.findOrganizations(mockTenantId);
    expect(mockPrisma.organizations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: mockTenantId }) })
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
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: mockTenantId }) })
    );
  });

  it('getInstitutions scopes to tenant', async () => {
    mockPrisma.organizations.findMany.mockResolvedValue([]);
    await service.getInstitutions(mockTenantId);
    expect(mockPrisma.organizations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: mockTenantId }) })
    );
  });
});
