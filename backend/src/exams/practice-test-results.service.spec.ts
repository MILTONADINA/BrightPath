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

  it('refuses results for owner-gated content without persisting them', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.practice_test_results.create.mockResolvedValue({ id: 'res-1' });

    await expect(service.submit(USER, dto, SCOPE)).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'EXAMS.PRACTICE_CATALOGUE.NOT_AVAILABLE',
      }),
    });
    expect(prisma.practice_test_results.create).not.toHaveBeenCalled();
  });

  it('excludes soft-deleted students via the canonical guard', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.practice_test_results.create.mockResolvedValue({ id: 'res-3' });

    await expect(service.submit(USER, dto, SCOPE)).rejects.toMatchObject({
      status: 503,
    });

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

  it('does not bypass refusal when moduleId and timeSpentMinutes are omitted', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.students.findFirst.mockResolvedValue({ id: STUDENT });
    prisma.practice_test_results.create.mockResolvedValue({ id: 'res-2' });

    await expect(
      service.submit(
        USER,
        { examType: 'kcpe', studentId: STUDENT, score: 50 },
        SCOPE,
      ),
    ).rejects.toMatchObject({ status: 503 });
    expect(prisma.practice_test_results.create).not.toHaveBeenCalled();
    expect(prisma.students.findFirst).toHaveBeenCalledTimes(1);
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
