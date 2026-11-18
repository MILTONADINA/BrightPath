import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { UniversityExamsService } from './university-exams.service';
import { UniversityExamScheduleService } from './university-exam-schedule.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('FR-007 exam schedule provenance and publication', () => {
  const TENANT = 'tenant-1';
  const USER = 'officer-1';
  const context = universityTestContext(TENANT, USER);
  const PERIOD = 'p1';
  const OFFERING = 'co1';
  const SLOT_ID = 'tt1';
  // Africa/Lusaka is UTC+2 with no daylight saving: 09:00-11:00 local is 07:00-09:00Z.
  const TZ = 'Africa/Lusaka';
  const START = new Date('2026-05-10T07:00:00.000Z');
  const END = new Date('2026-05-10T09:00:00.000Z');

  const prisma = {
    tenants: { findFirst: jest.fn() },
    semesters: { findFirst: jest.fn() },
    course_offerings: { findFirst: jest.fn() },
    university_exam_periods: { findFirst: jest.fn() },
    university_exam_mode_activations: { findFirst: jest.fn() },
    university_exam_timetable: {
      create: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    university_exam_venues: { findFirst: jest.fn() },
    university_exam_venue_evidence: { findMany: jest.fn() },
    university_exam_invigilators: { findMany: jest.fn() },
    staff: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const db = prisma as unknown as PrismaService;
  let examsService: UniversityExamsService;
  let scheduleService: UniversityExamScheduleService;

  const draftBody = {
    exam_period_id: PERIOD,
    course_offering_id: OFFERING,
    exam_date: '2026-05-10',
    start_time: '09:00',
    end_time: '11:00',
  };

  /** A drafted slot exactly as createTimetableSlot persists it. */
  const draftSlot = (overrides: Record<string, unknown> = {}) => ({
    id: SLOT_ID,
    tenant_id: TENANT,
    exam_venue_id: null,
    exam_date: new Date('2026-05-10T00:00:00.000Z'),
    start_time: new Date('1970-01-01T09:00:00.000Z'),
    end_time: new Date('1970-01-01T11:00:00.000Z'),
    school_timezone: TZ,
    calendar_id: 'gregorian',
    start_instant: START,
    end_instant: END,
    published_at: null,
    ...overrides,
  });

  beforeEach(() => {
    examsService = new UniversityExamsService(db);
    scheduleService = new UniversityExamScheduleService(db);
    prisma.tenants.findFirst.mockResolvedValue({ timezone: TZ });
    prisma.university_exam_periods.findFirst.mockResolvedValue({
      id: PERIOD,
      semester_id: null,
      start_date: null,
      end_date: null,
    });
    prisma.university_exam_mode_activations.findFirst.mockResolvedValue({
      exam_mode: 'written',
      status: 'approved',
      activation_version: 1,
    });
    prisma.course_offerings.findFirst.mockResolvedValue({
      id: OFFERING,
      academic_year_id: 'ay1',
      semester: 1,
    });
    prisma.university_exam_timetable.create.mockResolvedValue({ id: SLOT_ID });
    prisma.university_exam_invigilators.findMany.mockResolvedValue([]);
    prisma.staff.findMany.mockResolvedValue([]);
    prisma.$transaction.mockImplementation(
      (callback: (tx: PrismaService) => unknown) => callback(db),
    );
  });

  afterEach(() => jest.clearAllMocks());

  describe('draft creation', () => {
    it('FR-007: stores canonical instants, school timezone and calendar version on the draft', async () => {
      await examsService.createTimetableEntry(context, draftBody);

      expect(prisma.university_exam_timetable.create).toHaveBeenCalledTimes(1);
      const data =
        prisma.university_exam_timetable.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        school_timezone: TZ,
        calendar_id: 'gregorian',
        start_instant: START,
        end_instant: END,
      });
      expect(data.published_at).toBeUndefined();
    });

    it('FR-007: refuses an offering from another academic year than the period semester', async () => {
      prisma.university_exam_periods.findFirst.mockResolvedValue({
        id: PERIOD,
        semester_id: 's1',
        start_date: null,
        end_date: null,
      });
      prisma.semesters.findFirst.mockResolvedValue({
        academic_year_id: 'ay1',
        semester_number: 1,
      });
      prisma.course_offerings.findFirst.mockResolvedValue({
        id: OFFERING,
        academic_year_id: 'ay2',
        semester: 1,
      });

      await expect(
        examsService.createTimetableEntry(context, draftBody),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.university_exam_timetable.create).not.toHaveBeenCalled();
    });

    it('FR-007: refuses an offering from another semester number of the same year', async () => {
      prisma.university_exam_periods.findFirst.mockResolvedValue({
        id: PERIOD,
        semester_id: 's1',
        start_date: null,
        end_date: null,
      });
      prisma.semesters.findFirst.mockResolvedValue({
        academic_year_id: 'ay1',
        semester_number: 2,
      });

      await expect(
        examsService.createTimetableEntry(context, draftBody),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.university_exam_timetable.create).not.toHaveBeenCalled();
    });

    it('FR-007: refuses an exam date outside the exam period dates', async () => {
      prisma.university_exam_periods.findFirst.mockResolvedValue({
        id: PERIOD,
        semester_id: null,
        start_date: new Date('2026-05-01T00:00:00.000Z'),
        end_date: new Date('2026-05-05T00:00:00.000Z'),
      });

      await expect(
        examsService.createTimetableEntry(context, draftBody),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.university_exam_timetable.create).not.toHaveBeenCalled();
    });

    it('FR-007: a period in another tenant is not found and nothing is drafted', async () => {
      prisma.university_exam_periods.findFirst.mockResolvedValue(null);

      await expect(
        examsService.createTimetableEntry(context, draftBody),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.university_exam_timetable.create).not.toHaveBeenCalled();
    });
  });

  describe('publication', () => {
    it('FR-007: revalidates the schedule and publishes once with a guarded transition', async () => {
      prisma.university_exam_timetable.findFirst
        .mockResolvedValueOnce(draftSlot())
        .mockResolvedValueOnce(
          draftSlot({ published_at: new Date(), published_by: USER }),
        );
      prisma.university_exam_timetable.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await scheduleService.publishSlot(context, SLOT_ID);

      expect(result).toMatchObject({ id: SLOT_ID, published_by: USER });
      expect(prisma.university_exam_timetable.updateMany).toHaveBeenCalledWith({
        where: { id: SLOT_ID, tenant_id: TENANT, published_at: null },
        data: { published_at: expect.any(Date), published_by: USER },
      });
    });

    it('FR-007: refuses publication when the school timezone changed after drafting', async () => {
      prisma.university_exam_timetable.findFirst.mockResolvedValue(draftSlot());
      prisma.tenants.findFirst.mockResolvedValue({
        timezone: 'Africa/Johannesburg',
      });

      await expect(
        scheduleService.publishSlot(context, SLOT_ID),
      ).rejects.toThrow(ConflictException);
      expect(
        prisma.university_exam_timetable.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-007: refuses publication when the stored canonical instants no longer match', async () => {
      prisma.university_exam_timetable.findFirst.mockResolvedValue(
        draftSlot({ start_instant: new Date('2026-05-10T08:00:00.000Z') }),
      );

      await expect(
        scheduleService.publishSlot(context, SLOT_ID),
      ).rejects.toThrow(ConflictException);
      expect(
        prisma.university_exam_timetable.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-007: refuses publication when the venue evidence has lapsed (stale venue reference)', async () => {
      prisma.university_exam_timetable.findFirst.mockResolvedValue(
        draftSlot({ exam_venue_id: 'v1' }),
      );
      prisma.university_exam_venues.findFirst.mockResolvedValue({
        id: 'v1',
        capacity: 30,
        is_active: true,
      });
      prisma.university_exam_venue_evidence.findMany.mockResolvedValue([]);

      await expect(
        scheduleService.publishSlot(context, SLOT_ID),
      ).rejects.toThrow(ConflictException);
      expect(
        prisma.university_exam_timetable.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-007: a venue deleted from the tenant after drafting is a stale reference conflict', async () => {
      prisma.university_exam_timetable.findFirst.mockResolvedValue(
        draftSlot({ exam_venue_id: 'v9' }),
      );
      prisma.university_exam_venues.findFirst.mockResolvedValue(null);

      await expect(
        scheduleService.publishSlot(context, SLOT_ID),
      ).rejects.toThrow('Exam venue reference is stale');
      expect(
        prisma.university_exam_timetable.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-007: refuses publication when an assigned invigilator no longer holds staff authority', async () => {
      prisma.university_exam_timetable.findFirst.mockResolvedValue(draftSlot());
      prisma.university_exam_invigilators.findMany.mockResolvedValue([
        { staff_id: 'staff-1' },
      ]);
      prisma.staff.findMany.mockResolvedValue([]);

      await expect(
        scheduleService.publishSlot(context, SLOT_ID),
      ).rejects.toThrow(ConflictException);
      expect(
        prisma.university_exam_timetable.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-007: replaying publication of a published slot returns it without a second write', async () => {
      const published = draftSlot({
        published_at: new Date('2026-05-09T10:00:00.000Z'),
      });
      prisma.university_exam_timetable.findFirst.mockResolvedValue(published);

      await expect(scheduleService.publishSlot(context, SLOT_ID)).resolves.toBe(
        published,
      );
      expect(
        prisma.university_exam_timetable.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('FR-007: a concurrent publication that wins the guard conflicts for the loser', async () => {
      prisma.university_exam_timetable.findFirst.mockResolvedValue(draftSlot());
      prisma.university_exam_timetable.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        scheduleService.publishSlot(context, SLOT_ID),
      ).rejects.toThrow(ConflictException);
    });

    it('FR-007: a slot in another tenant is not found and nothing is published', async () => {
      prisma.university_exam_timetable.findFirst.mockResolvedValue(null);

      await expect(
        scheduleService.publishSlot(context, SLOT_ID),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.university_exam_timetable.findFirst).toHaveBeenCalledWith({
        where: { id: SLOT_ID, tenant_id: TENANT },
      });
      expect(
        prisma.university_exam_timetable.updateMany,
      ).not.toHaveBeenCalled();
    });
  });
});
