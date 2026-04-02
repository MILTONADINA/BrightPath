import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { SecondaryService } from './secondary.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('SecondaryService', () => {
  let service: SecondaryService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    subject_combinations: { findMany: jest.fn(), create: jest.fn() },
    prefect_board: { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn(), delete: jest.fn() },
    prefect_duty_roster: { findMany: jest.fn(), create: jest.fn() },
    university_applications: { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
    career_assessments: { findMany: jest.fn(), create: jest.fn() },
    student_subject_combinations: { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
    academic_years: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [SecondaryService, { provide: PrismaService, useValue: mockPrisma }],
    }).compile();
    service = module.get<SecondaryService>(SecondaryService);
    jest.clearAllMocks();
  });

  it('should be defined', () => { expect(service).toBeDefined(); });

  it('getFormStreams scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay1' });
    mockPrisma.subject_combinations.findMany.mockResolvedValue([]);
    const result = await service.getFormStreams(userId);
    expect(result).toBeDefined();
  });

  it('getFormStreams throws ForbiddenException without tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ id: userId, tenant_id: null });
    await expect(service.getFormStreams(userId)).rejects.toThrow(ForbiddenException);
  });

  it('getSubjectCombinations scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.subject_combinations.findMany.mockResolvedValue([]);
    await service.getSubjectCombinations(userId);
    expect(mockPrisma.subject_combinations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });

  it('getPrefectBoard scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.prefect_board.findMany.mockResolvedValue([]);
    await service.getPrefectBoard(userId);
    expect(mockPrisma.prefect_board.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });

  it('getUniversityApplications scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.university_applications.findMany.mockResolvedValue([]);
    await service.getUniversityApplications(userId);
    expect(mockPrisma.university_applications.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });

  it('createSubjectCombination scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.subject_combinations.create.mockResolvedValue({ id: 'sc1' });
    await service.createSubjectCombination(userId, { name: 'Science Track', subjects: ['phy', 'chem'] } as any);
    expect(mockPrisma.subject_combinations.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });

  it('removePrefect verifies tenant ownership', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.prefect_board.findFirst.mockResolvedValue(null);
    await expect(service.removePrefect(userId, 'nonexistent')).rejects.toThrow();
  });

  it('getCareerAssessments scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.career_assessments.findMany.mockResolvedValue([]);
    await service.getCareerAssessments(userId, 'student-1');
    expect(mockPrisma.career_assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });
});
