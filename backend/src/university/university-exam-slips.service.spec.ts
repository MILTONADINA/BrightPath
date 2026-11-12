import { ConflictException, NotFoundException } from '@nestjs/common';
import { UniversityExamSlipsService } from './university-exam-slips.service';
import { UniversityExamArrangementsService } from './university-exam-arrangements.service';
import {
  IssueExamSlipDto,
  RequestExamArrangementDto,
} from './dto/university-exam-slip.dto';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('FR-013 admission slips and arrangement requests', () => {
  const TENANT = 'tenant-1';
  const REG = '00000000-0000-0000-0000-0000000000d1';
  const STUDENT = '00000000-0000-0000-0000-0000000000e1';
  const INTENT = '00000000-0000-0000-0000-0000000000f1';
  const context = universityTestContext(TENANT, 'officer-1');
  const slipBody: IssueExamSlipDto = { intent_id: INTENT };
  const arrangementBody: RequestExamArrangementDto = {
    reason: 'Extra time for reading difficulty',
    intent_id: INTENT,
  };

  const tx = {
    university_exam_registrations: { findFirst: jest.fn() },
    university_exam_slips: { create: jest.fn() },
  };
  const prisma = {
    tenants: { findFirst: jest.fn() },
    university_exam_registrations: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
    },
    university_exam_slips: { findFirst: jest.fn() },
    university_exam_arrangement_requests: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  let slips: UniversityExamSlipsService;
  let arrangements: UniversityExamArrangementsService;

  beforeEach(() => {
    slips = new UniversityExamSlipsService(prisma as unknown as PrismaService);
    arrangements = new UniversityExamArrangementsService(
      prisma as unknown as PrismaService,
    );
    prisma.tenants.findFirst.mockResolvedValue({ timezone: 'Africa/Lusaka' });
    prisma.university_exam_slips.findFirst.mockResolvedValue(null);
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-013: issues a slip for the approved registration and its own learner, without reading payment state', async () => {
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG,
      status: 'approved',
      student_id: STUDENT,
    });
    tx.university_exam_registrations.findFirst.mockResolvedValue({ id: REG });
    tx.university_exam_slips.create.mockResolvedValue({ id: 'slip-1' });

    const result = await slips.issueSlip(context, REG, slipBody);

    expect(result).toEqual({ id: 'slip-1' });
    expect(tx.university_exam_slips.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        registration_id: REG,
        recipient_student_id: STUDENT,
        issued_by: 'officer-1',
        intent_id: INTENT,
        clock_timezone: 'Africa/Lusaka',
      }),
    });
    expect(prisma.university_exam_registrations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: REG, tenant_id: TENANT },
      }),
    );
  });

  it('FR-013: refuses a slip while the registration is under review, with no write', async () => {
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG,
      status: 'pending',
      student_id: STUDENT,
    });

    await expect(
      slips.issueSlip(context, REG, slipBody),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.university_exam_slips.create).not.toHaveBeenCalled();
  });

  it('FR-013: refuses a slip when the approval is withdrawn between read and write, with no slip created', async () => {
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG,
      status: 'approved',
      student_id: STUDENT,
    });
    tx.university_exam_registrations.findFirst.mockResolvedValue(null);

    await expect(
      slips.issueSlip(context, REG, slipBody),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.university_exam_slips.create).not.toHaveBeenCalled();
  });

  it('FR-013: refuses a registration outside the tenant as not found, with no write', async () => {
    prisma.university_exam_registrations.findFirst.mockResolvedValue(null);

    await expect(
      slips.issueSlip(context, REG, slipBody),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.university_exam_slips.create).not.toHaveBeenCalled();
  });

  it('FR-013: replays a repeated slip intent without issuing a second slip', async () => {
    prisma.university_exam_slips.findFirst.mockResolvedValue({
      id: 'slip-1',
      registration_id: REG,
    });

    await expect(slips.issueSlip(context, REG, slipBody)).resolves.toEqual({
      id: 'slip-1',
      registration_id: REG,
    });
    expect(tx.university_exam_slips.create).not.toHaveBeenCalled();
  });

  it('FR-013: refuses an intent already used for a slip on a different registration', async () => {
    prisma.university_exam_slips.findFirst.mockResolvedValue({
      id: 'slip-1',
      registration_id: '00000000-0000-0000-0000-0000000000d2',
    });

    await expect(
      slips.issueSlip(context, REG, slipBody),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-013: records an arrangement request without approving it or moving the registration', async () => {
    prisma.university_exam_arrangement_requests.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG,
      status: 'pending',
    });
    prisma.university_exam_arrangement_requests.create.mockResolvedValue({
      id: 'arr-1',
    });

    const result = await arrangements.requestArrangement(
      context,
      REG,
      arrangementBody,
    );

    expect(result).toEqual({ id: 'arr-1' });
    expect(
      prisma.university_exam_arrangement_requests.create,
    ).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        registration_id: REG,
        requested_by: 'officer-1',
        reason: 'Extra time for reading difficulty',
        clock_timezone: 'Africa/Lusaka',
      }),
    });
    expect(
      prisma.university_exam_registrations.updateMany,
    ).not.toHaveBeenCalled();
    expect(prisma.university_exam_registrations.update).not.toHaveBeenCalled();
  });

  it('FR-013: refuses an arrangement request for a registration outside the tenant', async () => {
    prisma.university_exam_arrangement_requests.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_registrations.findFirst.mockResolvedValue(null);

    await expect(
      arrangements.requestArrangement(context, REG, arrangementBody),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.university_exam_arrangement_requests.create,
    ).not.toHaveBeenCalled();
  });
});
