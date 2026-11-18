import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { UniversityExamInvigilatorAcknowledgmentService } from './university-exam-invigilator-acknowledgment.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('FR-011 invigilator acknowledgment records', () => {
  const TENANT = 'tenant-1';
  const ACTOR = 'officer-1';
  const SLOT = '00000000-0000-0000-0000-0000000000e1';
  const STAFF = '00000000-0000-0000-0000-0000000000e2';
  const INTENT = '00000000-0000-0000-0000-0000000000e3';
  const context = universityTestContext(TENANT, ACTOR);
  // Africa/Lusaka is UTC+2; the frozen instant is 2026-05-10T10:00:00Z.
  const NOW = new Date('2026-05-10T10:00:00.000Z');

  const prisma = {
    tenants: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    university_exam_timetable: { findFirst: jest.fn() },
    university_exam_invigilator_acknowledgments: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
  };
  const db = prisma as unknown as PrismaService;
  let service: UniversityExamInvigilatorAcknowledgmentService;

  const body = {
    tertiary_exam_timetable_id: SLOT,
    staff_id: STAFF,
    intent_id: INTENT,
  };

  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW);
    service = new UniversityExamInvigilatorAcknowledgmentService(db);
    prisma.tenants.findFirst.mockResolvedValue({ timezone: 'Africa/Lusaka' });
    prisma.university_exam_timetable.findFirst.mockResolvedValue({ id: SLOT });
    prisma.staff.findFirst.mockResolvedValue({ id: STAFF });
    prisma.university_exam_invigilator_acknowledgments.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_invigilator_acknowledgments.create.mockResolvedValue(
      { id: 'ack-1' },
    );
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('FR-011: records the acknowledgment with the actor, intent and local and canonical time', async () => {
    const result = await service.record(context, body);

    expect(result).toEqual({ id: 'ack-1' });
    expect(
      prisma.university_exam_invigilator_acknowledgments.create,
    ).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        tertiary_exam_timetable_id: SLOT,
        staff_id: STAFF,
        acknowledged_by: ACTOR,
        intent_id: INTENT,
        local_time: new Date('2026-05-10T12:00:00.000Z'),
        clock_timezone: 'Africa/Lusaka',
        acknowledged_instant: NOW,
      },
    });
  });

  it('FR-011: a staff member whose authority has lapsed is refused with no write', async () => {
    prisma.staff.findFirst.mockResolvedValue(null);

    await expect(service.record(context, body)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(
      prisma.university_exam_invigilator_acknowledgments.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-011: a slot outside the caller tenant is not found with no write', async () => {
    prisma.university_exam_timetable.findFirst.mockResolvedValue(null);

    await expect(service.record(context, body)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(
      prisma.university_exam_invigilator_acknowledgments.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-011: a replayed intent returns the stored acknowledgment without a second write', async () => {
    prisma.university_exam_invigilator_acknowledgments.findFirst.mockResolvedValue(
      { id: 'ack-1', tertiary_exam_timetable_id: SLOT, staff_id: STAFF },
    );

    await expect(service.record(context, body)).resolves.toMatchObject({
      id: 'ack-1',
    });
    expect(
      prisma.university_exam_invigilator_acknowledgments.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-011: an intent reused for another staff member conflicts', async () => {
    prisma.university_exam_invigilator_acknowledgments.findFirst.mockResolvedValue(
      { id: 'ack-1', tertiary_exam_timetable_id: SLOT, staff_id: 'other' },
    );

    await expect(service.record(context, body)).rejects.toThrow(
      'intent_id was already used for another acknowledgment',
    );
  });

  it('FR-011: a racing duplicate acknowledgment for the slot conflicts', async () => {
    prisma.university_exam_invigilator_acknowledgments.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(service.record(context, body)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
