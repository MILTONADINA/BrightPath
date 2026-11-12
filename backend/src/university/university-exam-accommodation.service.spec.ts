import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityExamAccommodationService } from './university-exam-accommodation.service';
import { RecordAccommodationDecisionDto } from './dto/university-exam-accommodation.dto';
import { universityTestContext } from './university-test-context.spec-helper';

const REG_ID = '11111111-1111-4111-8111-111111111111';
const SLOT_ID = '22222222-2222-4222-8222-222222222222';
const INTENT = '33333333-3333-4333-8333-333333333333';

function body(overrides: Record<string, unknown> = {}) {
  return plainToInstance(RecordAccommodationDecisionDto, {
    expected_version: 0,
    decision_status: 'approved',
    operational_adjustments: ['extra_time'],
    reason: '  Approved by the accessibility panel  ',
    intent_id: INTENT,
    ...overrides,
  });
}

describe('UniversityExamAccommodationService (FR-019)', () => {
  let service: UniversityExamAccommodationService;
  let prisma: any;
  let tx: any;
  const context = universityTestContext('t1', 'u1');

  beforeEach(async () => {
    tx = {
      university_exam_accommodation_decisions: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
    };
    prisma = {
      university_exam_registrations: { findFirst: jest.fn() },
      university_exam_accommodation_decisions: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      university_exam_timetable: { findFirst: jest.fn() },
      university_exam_seat_reservations: { findMany: jest.fn() },
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityExamAccommodationService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(UniversityExamAccommodationService);
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-019 records version 1 bound to the tenant registration, reason trimmed', async () => {
    prisma.university_exam_accommodation_decisions.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG_ID,
    });
    tx.university_exam_accommodation_decisions.findFirst.mockResolvedValue(
      null,
    );
    tx.university_exam_accommodation_decisions.create.mockResolvedValue({
      id: 'd1',
      decision_version: 1,
    });

    const result = await service.recordDecision(context, REG_ID, body());

    expect(prisma.university_exam_registrations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: REG_ID, tenant_id: 't1' } }),
    );
    expect(
      tx.university_exam_accommodation_decisions.create,
    ).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        registration_id: REG_ID,
        decision_version: 1,
        decision_status: 'approved',
        operational_adjustments: ['extra_time'],
        reason: 'Approved by the accessibility panel',
        recorded_by: 'u1',
        intent_id: INTENT,
      }),
    });
    expect(result).toEqual({ id: 'd1', decision_version: 1 });
  });

  it('FR-019 refuses a stale expected_version and creates nothing', async () => {
    prisma.university_exam_accommodation_decisions.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: REG_ID,
    });
    tx.university_exam_accommodation_decisions.findFirst.mockResolvedValue({
      decision_version: 2,
    });

    await expect(
      service.recordDecision(context, REG_ID, body({ expected_version: 1 })),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      tx.university_exam_accommodation_decisions.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-019 replays a repeated intent without a second version', async () => {
    prisma.university_exam_accommodation_decisions.findFirst.mockResolvedValue({
      registration_id: REG_ID,
      decision_status: 'approved',
      decision_version: 1,
    });

    const result = await service.recordDecision(context, REG_ID, body());

    expect(result).toEqual(expect.objectContaining({ decision_version: 1 }));
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-019 refuses a registration outside the tenant', async () => {
    prisma.university_exam_accommodation_decisions.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_registrations.findFirst.mockResolvedValue(null);

    await expect(
      service.recordDecision(context, REG_ID, body()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-019 refuses any adjustment outside the operational vocabulary', async () => {
    const errors = await validate(
      body({ operational_adjustments: ['diagnosis_asd'] }),
    );
    expect(errors.map((e) => e.property)).toContain('operational_adjustments');
  });

  it('FR-019 projects only operational fields; withdrawn and missing decisions apply nothing', async () => {
    prisma.university_exam_timetable.findFirst.mockResolvedValue({
      id: SLOT_ID,
    });
    prisma.university_exam_seat_reservations.findMany.mockResolvedValue([
      { registration_id: 'r1', seat_number: 1 },
      { registration_id: 'r2', seat_number: 2 },
      { registration_id: 'r3', seat_number: 3 },
    ]);
    prisma.university_exam_accommodation_decisions.findMany.mockResolvedValue([
      {
        registration_id: 'r1',
        decision_status: 'approved',
        operational_adjustments: ['extra_time', 'scribe'],
        decision_version: 2,
      },
      {
        registration_id: 'r2',
        decision_status: 'withdrawn',
        operational_adjustments: ['scribe'],
        decision_version: 3,
      },
    ]);

    const rows = await service.projectForTimetable(context, SLOT_ID);

    expect(rows).toEqual([
      {
        registration_id: 'r1',
        seat_number: 1,
        status: 'approved',
        operational_adjustments: ['extra_time', 'scribe'],
        decision_version: 2,
      },
      {
        registration_id: 'r2',
        seat_number: 2,
        status: 'withdrawn',
        operational_adjustments: [],
        decision_version: 3,
      },
      {
        registration_id: 'r3',
        seat_number: 3,
        status: 'none',
        operational_adjustments: [],
        decision_version: null,
      },
    ]);
    for (const row of rows) {
      expect(Object.keys(row)).not.toEqual(
        expect.arrayContaining(['reason', 'recorded_by', 'intent_id']),
      );
    }
    expect(
      prisma.university_exam_accommodation_decisions.findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't1',
          registration_id: { in: ['r1', 'r2', 'r3'] },
        },
        distinct: ['registration_id'],
        take: 100,
      }),
    );
  });

  it('FR-019 refuses a projection for a slot outside the tenant', async () => {
    prisma.university_exam_timetable.findFirst.mockResolvedValue(null);
    await expect(
      service.projectForTimetable(context, SLOT_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.university_exam_seat_reservations.findMany,
    ).not.toHaveBeenCalled();
  });
});
