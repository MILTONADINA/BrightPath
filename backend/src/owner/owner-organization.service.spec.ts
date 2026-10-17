import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { OwnerOrganizationService } from './owner-organization.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OwnerOrganizationService', () => {
  let service: OwnerOrganizationService;
  const mockPrisma = {
    organizations: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };

  const tenantId = 'tenant-uuid-1';
  const orgId = 'org-uuid-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OwnerOrganizationService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<OwnerOrganizationService>(OwnerOrganizationService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('throws ForbiddenException when tenant context is missing', async () => {
    await expect(
      service.updateOrganization(orgId, '', { name: 'X' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(mockPrisma.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when org is not in caller tenant', async () => {
    mockPrisma.organizations.findFirst.mockResolvedValue(null);

    await expect(
      service.updateOrganization(orgId, tenantId, { name: 'X' }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(mockPrisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: orgId, tenant_id: tenantId },
      select: { id: true },
    });
    expect(mockPrisma.organizations.update).not.toHaveBeenCalled();
  });

  it('updates the org profile after verifying tenant ownership', async () => {
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: orgId });
    mockPrisma.organizations.update.mockResolvedValue({
      id: orgId,
      name: 'New Name',
    });

    const result = await service.updateOrganization(orgId, tenantId, {
      name: 'New Name',
      code: 'REG-123',
      email: 'admin@org.test',
      established_year: 2001,
    });

    expect(mockPrisma.organizations.update).toHaveBeenCalledWith({
      where: { id: orgId, tenant_id: tenantId },
      data: expect.objectContaining({
        name: 'New Name',
        code: 'REG-123',
        email: 'admin@org.test',
        established_year: 2001,
        updated_at: expect.any(Date),
      }),
    });
    expect(result).toEqual({ id: orgId, name: 'New Name' });
  });
});
