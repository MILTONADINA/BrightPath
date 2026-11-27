import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { UniversityExamDecisionsService } from './university-exam-decisions.service';
import { RecordRegistrationDecisionDto } from './dto/university-exam-decision.dto';
import { CreateExamRegistrationDto } from './dto/university-exams.dto';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('FR-004 exam registration decisions', () => {
  const TENANT = 'tenant-1';
  const REG = '00000000-0000-0000-0000-0000000000b1';
  const INTENT = '00000000-0000-0000-0000-0000000000c1';
  const context = universityTestContext(TENANT, 'officer-1');
  const body: RecordRegistrationDecisionDto = {
    to_status: 'approved',
    reason: 'Fees cleared by finance lane',
    intent_id: INTENT,
  };

  const tx = {
    university_exam_registrations: { updateMany: jest.fn() },
    university_exam_registration_decisions: { create: jest.fn() },
  };
  const prisma = {
    university_exam_registrations: { findFirst: jest.fn() },
    university_exam_registration_decisions: { findFirst: jest.fn() },
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  let service: UniversityExamDecisionsService;

  beforeEach(() => {
    service = new UniversityExamDecisionsService(
      prisma as unknown as PrismaService,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-004: approves a pending registration and records the decision in the same transaction', async () => {
    prisma.university_exam_registration_decisions.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG,
      status: 'pending',
    });
    tx.university_exam_registrations.updateMany.mockResolvedValue({ count: 1 });
    tx.university_exam_registration_decisions.create.mockResolvedValue({
      id: 'd1',
    });

    const result = await service.recordDecision(context, REG, body);

    expect(result).toEqual({ id: 'd1' });
    expect(tx.university_exam_registrations.updateMany).toHaveBeenCalledWith({
      where: { id: REG, tenant_id: TENANT, status: 'pending' },
      data: { status: 'approved' },
    });
    expect(
      tx.university_exam_registration_decisions.create,
    ).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        registration_id: REG,
        from_status: 'pending',
        to_status: 'approved',
        reason: 'Fees cleared by finance lane',
        actor_user_id: 'officer-1',
        intent_id: INTENT,
      }),
    });
  });

  it('FR-004: replays a repeated intent without a second status move', async () => {
    prisma.university_exam_registration_decisions.findFirst.mockResolvedValue({
      id: 'd1',
      registration_id: REG,
      to_status: 'approved',
    });

    await expect(service.recordDecision(context, REG, body)).resolves.toEqual(
      expect.objectContaining({ id: 'd1' }),
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-004: refuses an intent reused for a different registration or decision', async () => {
    prisma.university_exam_registration_decisions.findFirst.mockResolvedValue({
      id: 'd1',
      registration_id: 'other',
      to_status: 'approved',
    });

    await expect(
      service.recordDecision(context, REG, body),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-004: refuses a transition outside the decision policy (pending cannot be corrected)', async () => {
    prisma.university_exam_registration_decisions.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG,
      status: 'pending',
    });

    await expect(
      service.recordDecision(context, REG, { ...body, to_status: 'corrected' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-004: a lost compare-and-set writes no decision row', async () => {
    prisma.university_exam_registration_decisions.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG,
      status: 'pending',
    });
    tx.university_exam_registrations.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.recordDecision(context, REG, body),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      tx.university_exam_registration_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-004: a racing replay of the same intent returns the winning decision', async () => {
    prisma.university_exam_registration_decisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'winner',
        registration_id: REG,
        to_status: 'approved',
      });
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG,
      status: 'pending',
    });
    tx.university_exam_registrations.updateMany.mockResolvedValue({ count: 1 });
    tx.university_exam_registration_decisions.create.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );

    await expect(service.recordDecision(context, REG, body)).resolves.toEqual(
      expect.objectContaining({ id: 'winner' }),
    );
  });

  it('FR-004: a registration in another tenant is not found', async () => {
    prisma.university_exam_registration_decisions.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_registrations.findFirst.mockResolvedValue(null);

    await expect(
      service.recordDecision(context, REG, body),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.university_exam_registrations.findFirst).toHaveBeenCalledWith(
      {
        where: { id: REG, tenant_id: TENANT },
      },
    );
  });

  it('FR-004: a payment flag or diagnosis on a registration body is refused before any write', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    const meta = { type: 'body' as const, metatype: CreateExamRegistrationDto };
    const base = {
      exam_period_id: '00000000-0000-0000-0000-0000000000d1',
      course_registration_id: '00000000-0000-0000-0000-0000000000d2',
    };

    await expect(
      pipe.transform({ ...base, fee_paid: true }, meta),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      pipe.transform({ ...base, diagnosis: 'asthma' }, meta),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      pipe.transform({ ...base, status: 'approved' }, meta),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
