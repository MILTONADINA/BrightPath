import { ConflictException, NotFoundException } from '@nestjs/common';
import { UniversityExamSeatsService } from './university-exam-seats.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';
import { ReserveExamSeatDto } from './dto/university-exam-seat.dto';

describe('FR-010 seat reservations', () => {
  const TENANT = 'tenant-1';
  const SLOT = '00000000-0000-0000-0000-0000000000c1';
  const PERIOD = '00000000-0000-0000-0000-0000000000c2';
  const VENUE = '00000000-0000-0000-0000-0000000000c3';
  const CANDIDATE = '00000000-0000-0000-0000-0000000000c4';
  const OTHER_CANDIDATE = '00000000-0000-0000-0000-0000000000c5';
  const INTENT = '00000000-0000-0000-0000-0000000000c6';
  const context = universityTestContext(TENANT, 'officer-1');
  const body: ReserveExamSeatDto = {
    registration_id: CANDIDATE,
    seat_number: 12,
    intent_id: INTENT,
  };

  const prisma = {
    university_exam_timetable: { findFirst: jest.fn() },
    university_exam_venues: { findFirst: jest.fn() },
    university_exam_registrations: { findFirst: jest.fn() },
    university_exam_seat_reservations: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    },
  };
  let service: UniversityExamSeatsService;

  const publishedSlot = (overrides: Record<string, unknown> = {}) => ({
    id: SLOT,
    exam_period_id: PERIOD,
    exam_venue_id: VENUE,
    published_at: new Date('2026-05-09T10:00:00.000Z'),
    ...overrides,
  });

  beforeEach(() => {
    service = new UniversityExamSeatsService(
      prisma as unknown as PrismaService,
    );
    prisma.university_exam_timetable.findFirst.mockResolvedValue(
      publishedSlot(),
    );
    prisma.university_exam_venues.findFirst.mockResolvedValue({
      capacity: 30,
      is_active: true,
    });
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      exam_period_id: PERIOD,
      status: 'approved',
    });
    prisma.university_exam_seat_reservations.findFirst.mockResolvedValue(null);
    prisma.university_exam_seat_reservations.create.mockResolvedValue({
      id: 's1',
    });
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-010: reserves one exact seat per candidate in the venue', async () => {
    await expect(service.reserveSeat(context, SLOT, body)).resolves.toEqual({
      id: 's1',
    });
    expect(
      prisma.university_exam_seat_reservations.create,
    ).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        timetable_id: SLOT,
        registration_id: CANDIDATE,
        seat_number: 12,
        recorded_by: 'officer-1',
        intent_id: INTENT,
      },
    });
  });

  it('FR-010: refuses a seat beyond the venue capacity without writing', async () => {
    prisma.university_exam_venues.findFirst.mockResolvedValue({
      capacity: 10,
      is_active: true,
    });

    await expect(
      service.reserveSeat(context, SLOT, { ...body, seat_number: 11 }),
    ).rejects.toThrow(ConflictException);
    expect(
      prisma.university_exam_seat_reservations.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-010: refuses a seat in an inactive venue', async () => {
    prisma.university_exam_venues.findFirst.mockResolvedValue({
      capacity: 30,
      is_active: false,
    });

    await expect(service.reserveSeat(context, SLOT, body)).rejects.toThrow(
      ConflictException,
    );
    expect(
      prisma.university_exam_seat_reservations.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-010: refuses a candidate who is not approved for this period', async () => {
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      exam_period_id: PERIOD,
      status: 'pending',
    });

    await expect(service.reserveSeat(context, SLOT, body)).rejects.toThrow(
      ConflictException,
    );
    expect(
      prisma.university_exam_seat_reservations.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-010: refuses a candidate registered for another exam period', async () => {
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      exam_period_id: 'other-period',
      status: 'approved',
    });

    await expect(service.reserveSeat(context, SLOT, body)).rejects.toThrow(
      ConflictException,
    );
    expect(
      prisma.university_exam_seat_reservations.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-010: refuses seating on an unpublished slot and on a slot without a venue', async () => {
    prisma.university_exam_timetable.findFirst.mockResolvedValueOnce(
      publishedSlot({ published_at: null }),
    );
    await expect(service.reserveSeat(context, SLOT, body)).rejects.toThrow(
      ConflictException,
    );

    prisma.university_exam_timetable.findFirst.mockResolvedValueOnce(
      publishedSlot({ exam_venue_id: null }),
    );
    await expect(service.reserveSeat(context, SLOT, body)).rejects.toThrow(
      ConflictException,
    );
    expect(
      prisma.university_exam_seat_reservations.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-010: a candidate who already holds a seat in the session is refused by the unique key', async () => {
    prisma.university_exam_seat_reservations.create.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );

    await expect(service.reserveSeat(context, SLOT, body)).rejects.toThrow(
      'Candidate or seat is already reserved for this session',
    );
  });

  it('FR-010: racing allocations with matching counts cannot both take one seat', async () => {
    let taken = false;
    prisma.university_exam_seat_reservations.create.mockImplementation(
      ({ data }: { data: { seat_number: number } }) => {
        if (taken) {
          return Promise.reject(
            Object.assign(new Error('unique'), { code: 'P2002' }),
          );
        }
        taken = true;
        return Promise.resolve({ id: `seat-${data.seat_number}` });
      },
    );

    const results = await Promise.allSettled([
      service.reserveSeat(context, SLOT, body),
      service.reserveSeat(context, SLOT, {
        ...body,
        registration_id: OTHER_CANDIDATE,
        intent_id: '00000000-0000-0000-0000-0000000000c7',
      }),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    const rejected = results.find((r) => r.status === 'rejected') as
      PromiseRejectedResult | undefined;
    expect(rejected?.reason).toBeInstanceOf(ConflictException);
  });

  it('FR-010: a replayed intent returns the original seat without a second write', async () => {
    const original = {
      id: 's1',
      timetable_id: SLOT,
      registration_id: CANDIDATE,
      seat_number: 12,
    };
    prisma.university_exam_seat_reservations.findFirst.mockResolvedValue(
      original,
    );

    await expect(service.reserveSeat(context, SLOT, body)).resolves.toBe(
      original,
    );
    expect(
      prisma.university_exam_seat_reservations.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-010: reusing an intent for another seat conflicts', async () => {
    prisma.university_exam_seat_reservations.findFirst.mockResolvedValue({
      id: 's1',
      timetable_id: SLOT,
      registration_id: CANDIDATE,
      seat_number: 4,
    });

    await expect(service.reserveSeat(context, SLOT, body)).rejects.toThrow(
      ConflictException,
    );
  });

  it('FR-010: the list returns exact seats capped at 100 with the aggregate as a projection', async () => {
    prisma.university_exam_timetable.findFirst.mockResolvedValue({ id: SLOT });
    prisma.university_exam_seat_reservations.findMany.mockResolvedValue([
      { seat_number: 1 },
      { seat_number: 2 },
    ]);
    prisma.university_exam_seat_reservations.count.mockResolvedValue(2);

    await expect(service.listSeats(context, SLOT)).resolves.toEqual({
      seats: [{ seat_number: 1 }, { seat_number: 2 }],
      students_allocated: 2,
    });
    expect(
      prisma.university_exam_seat_reservations.findMany,
    ).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, timetable_id: SLOT },
      orderBy: { seat_number: 'asc' },
      take: 100,
    });
  });

  it('FR-010: a slot in another tenant is not found for seats', async () => {
    prisma.university_exam_timetable.findFirst.mockResolvedValue(null);

    await expect(service.listSeats(context, SLOT)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.reserveSeat(context, SLOT, body)).rejects.toThrow(
      NotFoundException,
    );
    expect(
      prisma.university_exam_seat_reservations.create,
    ).not.toHaveBeenCalled();
  });
});
