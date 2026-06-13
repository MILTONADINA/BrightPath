import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { SecondaryPrefectService } from './secondary-prefect.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('SecondaryPrefectService', () => {
  let service: SecondaryPrefectService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    prefect_board: {
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecondaryPrefectService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<SecondaryPrefectService>(SecondaryPrefectService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('removePrefect', () => {
    it('resolves the prefect tenant-scoped before updating', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.prefect_board.findFirst.mockResolvedValue({
        id: 'prefect-1',
        tenant_id: tenantId,
      });
      mockPrisma.prefect_board.update.mockResolvedValue({
        id: 'prefect-1',
        is_active: false,
      });

      const result = await service.removePrefect(userId, 'prefect-1');

      // Existence/ownership is checked against the caller's tenant.
      expect(mockPrisma.prefect_board.findFirst).toHaveBeenCalledWith({
        where: { id: 'prefect-1', tenant_id: tenantId },
      });
      expect(mockPrisma.prefect_board.update).toHaveBeenCalledWith({
        where: { id: 'prefect-1' },
        data: expect.objectContaining({ is_active: false }),
      });
      expect(result.is_active).toBe(false);
    });

    it('throws NotFoundException and never updates when the prefect belongs to another tenant (IDOR)', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // Cross-tenant row: findFirst scoped to the caller tenant returns null.
      mockPrisma.prefect_board.findFirst.mockResolvedValue(null);

      await expect(
        service.removePrefect(userId, 'other-tenant-prefect'),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.prefect_board.findFirst).toHaveBeenCalledWith({
        where: { id: 'other-tenant-prefect', tenant_id: tenantId },
      });
      // The bare-id update must NOT fire on a foreign-tenant row.
      expect(mockPrisma.prefect_board.update).not.toHaveBeenCalled();
    });

    it('throws ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });

      await expect(service.removePrefect(userId, 'prefect-1')).rejects.toThrow(
        ForbiddenException,
      );

      expect(mockPrisma.prefect_board.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.prefect_board.update).not.toHaveBeenCalled();
    });
  });
});
