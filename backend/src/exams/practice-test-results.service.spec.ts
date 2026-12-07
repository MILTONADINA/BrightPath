import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { PracticeTestResultsService } from './practice-test-results.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PracticeTestResultsService', () => {
  let service: PracticeTestResultsService;

  const prisma = {
    profiles: { findUnique: jest.fn() },
    students: { findFirst: jest.fn() },
    practice_test_results: { create: jest.fn() },
  };

  const USER = 'user-1';
  const TENANT = 'tenant-1';
  const STUDENT = '00000000-0000-0000-0000-000000000001';
  // SEC-009: a caller holding exactly one school (org-1).
  const SCOPE = { tenantWide: false, organizationIds: ['org-1'] };

  const dto = {
    examType: 'kcse',
    studentId: STUDENT,
    moduleId: '00000000-0000-0000-0000-000000000002',
    score: 85,
    timeSpentMinutes: 30,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PracticeTestResultsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(PracticeTestResultsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('persists a result stamped with the caller tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.practice_test_results.create.mockResolvedValue({ id: 'res-1' });

    const result = await service.submit(USER, dto, SCOPE);

    expect(result).toEqual({ id: 'res-1' });
    expect(prisma.practice_test_results.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        exam_type: 'kcse',
        student_id: STUDENT,
        score: 85,
        time_spent_minutes: 30,
      }),
    });
  });

  it('excludes soft-deleted students via the canonical guard', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.practice_test_results.create.mockResolvedValue({ id: 'res-3' });

    await service.submit(USER, dto, SCOPE);

    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: {
        id: STUDENT,
        tenant_id: TENANT,
        deleted_at: null,
        organization_id: { in: ['org-1'] },
      },
      select: { id: true },
    });
  });

  it('defaults moduleId and timeSpentMinutes to null when omitted', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.practice_test_results.create.mockResolvedValue({ id: 'res-2' });

    await service.submit(
      USER,
      { examType: 'kcpe', studentId: STUDENT, score: 50 },
      SCOPE,
    );

    const call = prisma.practice_test_results.create.mock.calls[0][0];
    expect(call.data.module_id).toBeNull();
    expect(call.data.time_spent_minutes).toBeNull();
  });

  it('throws BadRequest when caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.submit(USER, dto, SCOPE)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.practice_test_results.create).not.toHaveBeenCalled();
  });

  it('throws NotFound when the student is in another tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(service.submit(USER, dto, SCOPE)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.practice_test_results.create).not.toHaveBeenCalled();
  });
});
