import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { AssessmentsService } from './assessments.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AssessmentsService', () => {
  let service: AssessmentsService;
  const tenantId = 'tenant-1';

  const mockPrisma = {
    assessments: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    grades: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AssessmentsService, { provide: PrismaService, useValue: mockPrisma }],
    }).compile();
    service = module.get<AssessmentsService>(AssessmentsService);
    jest.clearAllMocks();
  });

  it('should be defined', () => { expect(service).toBeDefined(); });

  // findAll
  it('findAll scopes to tenant', async () => {
    mockPrisma.assessments.findMany.mockResolvedValue([]);
    await service.findAll(tenantId);
    expect(mockPrisma.assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ tenant_id: tenantId }) })
    );
  });

  it('findAll applies filters', async () => {
    mockPrisma.assessments.findMany.mockResolvedValue([]);
    await service.findAll(tenantId, { classId: 'c1', status: 'draft' });
    expect(mockPrisma.assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId, class_section_id: 'c1', status: 'draft' }),
      })
    );
  });

  it('findAll returns empty array when none exist', async () => {
    mockPrisma.assessments.findMany.mockResolvedValue([]);
    const result = await service.findAll(tenantId);
    expect(result).toEqual([]);
  });

  // findOne
  it('findOne returns assessment scoped to tenant', async () => {
    const assessment = { id: 'a1', tenant_id: tenantId, name: 'Test' };
    mockPrisma.assessments.findFirst.mockResolvedValue(assessment);
    const result = await service.findOne('a1', tenantId);
    expect(result).toEqual(assessment);
    expect(mockPrisma.assessments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'a1', tenant_id: tenantId } })
    );
  });

  it('findOne throws NotFoundException for missing assessment', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue(null);
    await expect(service.findOne('nonexistent', tenantId)).rejects.toThrow(NotFoundException);
  });

  // getStatistics
  it('getStatistics returns zeros for assessment with no grades', async () => {
    mockPrisma.grades.findMany.mockResolvedValue([]);
    const result = await service.getStatistics('a1', tenantId);
    expect(result).toEqual({ count: 0, average: 0, failRate: 0, passRate: 0, highest: 0, lowest: 0 });
  });

  it('getStatistics calculates correct pass/fail rates', async () => {
    mockPrisma.grades.findMany.mockResolvedValue([
      { marks_obtained: 80, max_marks: 100 },
      { marks_obtained: 40, max_marks: 100 },
      { marks_obtained: 60, max_marks: 100 },
    ]);
    const result = await service.getStatistics('a1', tenantId);
    expect(result.count).toBe(3);
    expect(result.highest).toBe(80);
    expect(result.lowest).toBe(40);
    expect(result.passRate).toBe(67); // 2/3 pass (>=50%)
    expect(result.failRate).toBe(33);
  });

  // update
  it('update throws NotFoundException for missing assessment', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue(null);
    await expect(service.update('nonexistent', tenantId, {} as any)).rejects.toThrow(NotFoundException);
  });

  it('update throws BadRequestException for released assessment', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({ id: 'a1', status: 'released' });
    await expect(service.update('a1', tenantId, {} as any)).rejects.toThrow(BadRequestException);
  });

  it('update succeeds for draft assessment', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({ id: 'a1', status: 'draft' });
    mockPrisma.assessments.update.mockResolvedValue({ id: 'a1', name: 'Updated' });
    const result = await service.update('a1', tenantId, { name: 'Updated' } as any);
    expect(result.name).toBe('Updated');
  });

  // delete
  it('delete throws NotFoundException for missing assessment', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue(null);
    await expect(service.delete('nonexistent', tenantId)).rejects.toThrow(NotFoundException);
  });

  it('delete throws BadRequestException when grades exist', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({ id: 'a1' });
    mockPrisma.grades.count.mockResolvedValue(5);
    await expect(service.delete('a1', tenantId)).rejects.toThrow(BadRequestException);
  });

  it('delete succeeds when no grades exist', async () => {
    mockPrisma.assessments.findFirst.mockResolvedValue({ id: 'a1' });
    mockPrisma.grades.count.mockResolvedValue(0);
    mockPrisma.assessments.deleteMany.mockResolvedValue({ count: 1 });
    await service.delete('a1', tenantId);
    expect(mockPrisma.assessments.deleteMany).toHaveBeenCalledWith({ where: { id: 'a1', tenant_id: tenantId } });
  });
});
