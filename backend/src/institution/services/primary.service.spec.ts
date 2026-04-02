import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { PrimaryService } from './primary.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('PrimaryService', () => {
  let service: PrimaryService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    kcpe_prep_modules: { findMany: jest.fn(), count: jest.fn().mockResolvedValue(0) },
    kcpe_student_progress: { findMany: jest.fn(), count: jest.fn().mockResolvedValue(0), create: jest.fn(), update: jest.fn(), aggregate: jest.fn().mockResolvedValue({ _avg: { score: null } }) },
    students: { findMany: jest.fn(), count: jest.fn() },
    reading_levels: { findMany: jest.fn(), create: jest.fn() },
    staff: { findFirst: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PrimaryService, { provide: PrismaService, useValue: mockPrisma }],
    }).compile();
    service = module.get<PrimaryService>(PrimaryService);
    jest.clearAllMocks();
  });

  it('should be defined', () => { expect(service).toBeDefined(); });

  it('findAllModules scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.kcpe_prep_modules.findMany.mockResolvedValue([]);
    await service.findAllModules(userId);
    expect(mockPrisma.kcpe_prep_modules.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });

  it('findAllModules throws ForbiddenException without tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ id: userId, tenant_id: null });
    await expect(service.findAllModules(userId)).rejects.toThrow(ForbiddenException);
  });

  it('getProgress scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.kcpe_student_progress.findMany.mockResolvedValue([]);
    await service.getProgress(userId);
    expect(mockPrisma.kcpe_student_progress.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });

  it('getStats returns tenant-scoped statistics', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.kcpe_prep_modules.findMany.mockResolvedValue([]);
    mockPrisma.kcpe_student_progress.count.mockResolvedValue(10);
    mockPrisma.students.count.mockResolvedValue(5);
    const result = await service.getStats(userId);
    expect(result).toBeDefined();
  });

  it('getReadingLevels scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.reading_levels.findMany.mockResolvedValue([]);
    await service.getReadingLevels(userId);
    expect(mockPrisma.reading_levels.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });

  it('recordReadingAssessment scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.reading_levels.create.mockResolvedValue({ id: 'rl-1' });
    await service.recordReadingAssessment(userId, { student_id: 's1', level: 'A', words_per_minute: 50 });
    expect(mockPrisma.reading_levels.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });
});
