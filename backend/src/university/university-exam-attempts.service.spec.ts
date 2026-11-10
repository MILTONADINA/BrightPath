import { ConflictException, NotFoundException } from '@nestjs/common';
import { UniversityExamAttemptsService } from './university-exam-attempts.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('FR-006 exam attempt identity and history', () => {
  const TENANT = 'tenant-1';
  const REG = '00000000-0000-0000-0000-0000000000b1';
  const INTENT = '00000000-0000-0000-0000-0000000000c2';
  const context = universityTestContext(TENANT, 'officer-1');
  const body = {
    attempt_kind: 'retake' as const,
    reason: 'Failed sitting, approved by board',
    intent_id: INTENT,
  };

  const tx = {
    university_exam_attempts: { findFirst: jest.fn(), create: jest.fn() },
  };
  const prisma = {
    university_exam_registrations: { findFirst: jest.fn() },
    university_exam_attempts: { findFirst: jest.fn() },
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  let service: UniversityExamAttemptsService;

  beforeEach(() => {
    service = new UniversityExamAttemptsService(
      prisma as unknown as PrismaService,
    );
    prisma.university_exam_attempts.findFirst.mockResolvedValue(null);
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG,
      status: 'approved',
    });
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-006: numbers a retake after the last recorded attempt and keeps the actor and reason', async () => {
    tx.university_exam_attempts.findFirst.mockResolvedValue({ attempt_no: 2 });
    tx.university_exam_attempts.create.mockResolvedValue({ id: 'a3' });

    await expect(service.recordAttempt(context, REG, body)).resolves.toEqual({
      id: 'a3',
    });
    expect(tx.university_exam_attempts.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        registration_id: REG,
        attempt_no: 3,
        attempt_kind: 'retake',
        reason: 'Failed sitting, approved by board',
        actor_user_id: 'officer-1',
        intent_id: INTENT,
      }),
    });
  });

  it('FR-006: the first history attempt after the registration itself is attempt 2', async () => {
    tx.university_exam_attempts.findFirst.mockResolvedValue(null);
    tx.university_exam_attempts.create.mockResolvedValue({ id: 'a2' });

    await service.recordAttempt(context, REG, {
      ...body,
      attempt_kind: 'supplementary',
    });
    expect(tx.university_exam_attempts.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ attempt_no: 2 }),
    });
  });

  it('FR-006: an additional attempt needs an approved registration', async () => {
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG,
      status: 'pending',
    });

    await expect(
      service.recordAttempt(context, REG, body),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-006: a repeated request after a lost response returns the original attempt', async () => {
    prisma.university_exam_attempts.findFirst.mockResolvedValue({
      id: 'a3',
      registration_id: REG,
      attempt_kind: 'retake',
    });

    await expect(service.recordAttempt(context, REG, body)).resolves.toEqual(
      expect.objectContaining({ id: 'a3' }),
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-006: a racing duplicate intent resolves to the single winning attempt', async () => {
    prisma.university_exam_attempts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'winner',
        registration_id: REG,
        attempt_kind: 'retake',
      });
    tx.university_exam_attempts.findFirst.mockResolvedValue({ attempt_no: 2 });
    tx.university_exam_attempts.create.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );

    await expect(service.recordAttempt(context, REG, body)).resolves.toEqual(
      expect.objectContaining({ id: 'winner' }),
    );
  });

  it('FR-006: an attempt number taken by a different intent is a typed conflict', async () => {
    tx.university_exam_attempts.findFirst.mockResolvedValue({ attempt_no: 2 });
    tx.university_exam_attempts.create.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );

    await expect(
      service.recordAttempt(context, REG, body),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-006: a registration in another tenant is not found', async () => {
    prisma.university_exam_registrations.findFirst.mockResolvedValue(null);

    await expect(
      service.recordAttempt(context, REG, body),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.university_exam_registrations.findFirst).toHaveBeenCalledWith(
      {
        where: { id: REG, tenant_id: TENANT },
      },
    );
  });
});
