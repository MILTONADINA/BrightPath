import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { JssService } from './jss.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('JssService', () => {
  let service: JssService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    jss_practical_assessments: { findMany: jest.fn(), create: jest.fn() },
    jss_practical_scores: { findMany: jest.fn(), create: jest.fn() },
    career_exploration_activities: { findMany: jest.fn(), create: jest.fn() },
    student_clubs: { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn(), update: jest.fn(), delete: jest.fn(), deleteMany: jest.fn() },
    club_memberships: { findMany: jest.fn(), findFirst: jest.fn(), create: jest.fn(), delete: jest.fn(), deleteMany: jest.fn() },
    staff: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    $queryRawUnsafe: jest.fn().mockResolvedValue([]),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [JssService, { provide: PrismaService, useValue: mockPrisma }],
    }).compile();
    service = module.get<JssService>(JssService);
    jest.clearAllMocks();
  });

  it('should be defined', () => { expect(service).toBeDefined(); });

  it('findAllAssessments scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.jss_practical_assessments.findMany.mockResolvedValue([]);
    await service.findAllAssessments(userId);
    expect(mockPrisma.jss_practical_assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });

  it('findAllAssessments throws ForbiddenException without tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ id: userId, tenant_id: null });
    await expect(service.findAllAssessments(userId)).rejects.toThrow(ForbiddenException);
  });

  it('createAssessment scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.jss_practical_assessments.create.mockResolvedValue({ id: 'a1' });
    await service.createAssessment(userId, { title: 'Test', subject: 'Science', class_id: 'c1', date: '2026-01-01' } as any);
    expect(mockPrisma.jss_practical_assessments.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });

  it('getClubs scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.student_clubs.findMany.mockResolvedValue([]);
    await service.getClubs(userId);
    expect(mockPrisma.student_clubs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });

  it('joinClub creates membership scoped to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1' });
    mockPrisma.club_memberships.findFirst.mockResolvedValue(null);
    mockPrisma.club_memberships.create.mockResolvedValue({ id: 'mem-1' });
    await service.joinClub(userId, { club_id: 'club-1', student_id: 's1' } as any);
    expect(mockPrisma.club_memberships.create).toHaveBeenCalled();
  });

  it('getScores scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.jss_practical_scores.findMany.mockResolvedValue([]);
    await service.getScores(userId);
    expect(mockPrisma.jss_practical_scores.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });

  it('findAllCareerActivities scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.career_exploration_activities.findMany.mockResolvedValue([]);
    await service.findAllCareerActivities(userId);
    expect(mockPrisma.career_exploration_activities.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });

  it('deleteClub scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.student_clubs.findFirst.mockResolvedValue({ id: 'club-1', tenant_id: tenantId });
    mockPrisma.club_memberships.deleteMany.mockResolvedValue({ count: 0 });
    mockPrisma.student_clubs.deleteMany.mockResolvedValue({ count: 1 });
    await service.deleteClub(userId, 'club-1');
    expect(mockPrisma.student_clubs.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });
});
