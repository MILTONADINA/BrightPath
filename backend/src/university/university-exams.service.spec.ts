import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { UniversityExamsService } from './university-exams.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('UniversityExamsService', () => {
  let service: UniversityExamsService;

  const prisma = {
    profiles: { findUnique: jest.fn() },
    semesters: { findFirst: jest.fn() },
    tenants: { findFirst: jest.fn() },
    university_exam_venue_evidence: { findMany: jest.fn() },
    university_exam_components: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    university_exam_periods: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    university_exam_registrations: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    course_offerings: { findFirst: jest.fn() },
    university_exam_venues: { findFirst: jest.fn() },
    university_exam_timetable: {
      create: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    university_exam_mode_activations: { findFirst: jest.fn() },
  };

  const USER = 'user-1';
  const TENANT = 'tenant-1';
  const context = universityTestContext(TENANT, USER);
  const SEM = '00000000-0000-0000-0000-000000000001';
  // A published period whose window (2026-05-01 to 2026-05-15, UTC) contains
  // the frozen registration clock used by the FR-003 cases below.
  const OPEN_PERIOD = {
    id: 'p1',
    status: 'published',
    version: 1,
    window_opens_at: new Date('2026-05-01T00:00:00.000Z'),
    window_closes_at: new Date('2026-05-15T00:00:00.000Z'),
    window_start_inclusive: true,
    window_end_inclusive: false,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityExamsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(UniversityExamsService);
    prisma.course_offerings.findFirst.mockResolvedValue({ id: 'co1' });
    prisma.tenants.findFirst.mockResolvedValue({ timezone: 'Africa/Lusaka' });
    prisma.university_exam_mode_activations.findFirst.mockImplementation(
      ({ where }: { where: { exam_mode: string } }) =>
        Promise.resolve(
          where.exam_mode === 'written'
            ? {
                exam_mode: 'written',
                status: 'approved',
                activation_version: 1,
              }
            : null,
        ),
    );
  });

  afterEach(() => jest.clearAllMocks());

  describe('listPeriods', () => {
    it('lists periods scoped to the caller tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findMany.mockResolvedValue([{ id: 'p1' }]);
      const result = await service.listPeriods(context);
      expect(result).toEqual([{ id: 'p1' }]);
      expect(prisma.university_exam_periods.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: TENANT } }),
      );
    });

    it('filters by semesterId when provided', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findMany.mockResolvedValue([]);
      await service.listPeriods(context, SEM);
      expect(prisma.university_exam_periods.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT, semester_id: SEM },
        }),
      );
    });
  });

  describe('listTimetable', () => {
    it('lists timetable entries scoped to the caller tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_timetable.findMany.mockResolvedValue([
        { id: 'tt1' },
      ]);
      const result = await service.listTimetable(context, 'p1');
      expect(result).toEqual([{ id: 'tt1' }]);
      expect(prisma.university_exam_timetable.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT, exam_period_id: 'p1' },
        }),
      );
    });

    it('omits the exam_period_id filter when none is supplied (ternary else arm)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_timetable.findMany.mockResolvedValue([]);
      await service.listTimetable(context);
      expect(prisma.university_exam_timetable.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: TENANT } }),
      );
    });
  });

  describe('createPeriod', () => {
    const dto = {
      semester_id: SEM,
      name: 'End of Sem 1',
      start_date: '2026-05-01',
      end_date: '2026-05-15',
    };

    it('creates a period stamped with the caller-resolved tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.semesters.findFirst.mockResolvedValue({ id: SEM });
      prisma.university_exam_periods.create.mockResolvedValue({ id: 'p1' });

      const result = await service.createPeriod(context, dto);

      expect(result).toEqual({ id: 'p1' });
      expect(prisma.university_exam_periods.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          semester_id: SEM,
          name: 'End of Sem 1',
          status: 'draft',
        }),
      });
    });

    it('uses the guard tenant without re-reading the mutable profile', async () => {
      prisma.semesters.findFirst.mockResolvedValue(null);
      await expect(service.createPeriod(context, dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('FR-003: refuses a period created as published (availability needs publication)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.semesters.findFirst.mockResolvedValue({ id: SEM });

      await expect(
        service.createPeriod(context, { ...dto, status: 'published' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.university_exam_periods.create).not.toHaveBeenCalled();
    });

    it('FR-003: refuses an inverted registration window', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.semesters.findFirst.mockResolvedValue({ id: SEM });

      await expect(
        service.createPeriod(context, {
          ...dto,
          window_opens_at: '2026-05-15T00:00:00.000Z',
          window_closes_at: '2026-05-01T00:00:00.000Z',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.university_exam_periods.create).not.toHaveBeenCalled();
    });

    it('throws NotFound when the semester is in another tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.semesters.findFirst.mockResolvedValue(null);
      await expect(service.createPeriod(context, dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.university_exam_periods.create).not.toHaveBeenCalled();
    });

    // R86 business-logic: a period whose end_date precedes start_date is a
    // negative-duration window and must be rejected before the create.
    it('R86: throws BadRequest when end_date is before start_date (no create)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.semesters.findFirst.mockResolvedValue({ id: SEM });

      await expect(
        service.createPeriod(context, {
          ...dto,
          start_date: '2026-05-15',
          end_date: '2026-05-01',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.university_exam_periods.create).not.toHaveBeenCalled();
    });
  });

  describe('listRegistrations', () => {
    it('scopes the query to the caller tenant and filters', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_registrations.findMany.mockResolvedValue([]);

      await service.listRegistrations(context, { examPeriodId: 'p1' });

      expect(
        prisma.university_exam_registrations.findMany,
      ).toHaveBeenCalledWith({
        where: { tenant_id: TENANT, exam_period_id: 'p1' },
        orderBy: { created_at: 'desc' },
        take: 100,
      });
    });

    it('applies the studentId filter (and not examPeriodId) when only studentId is given', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_registrations.findMany.mockResolvedValue([]);

      await service.listRegistrations(context, { studentId: 'stu-1' });

      expect(
        prisma.university_exam_registrations.findMany,
      ).toHaveBeenCalledWith({
        where: { tenant_id: TENANT, student_id: 'stu-1' },
        orderBy: { created_at: 'desc' },
        take: 100,
      });
    });

    it('omits both optional filters when neither is supplied (else arms)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_registrations.findMany.mockResolvedValue([]);

      await service.listRegistrations(context, {});

      expect(
        prisma.university_exam_registrations.findMany,
      ).toHaveBeenCalledWith({
        where: { tenant_id: TENANT },
        orderBy: { created_at: 'desc' },
        take: 100,
      });
    });
  });

  describe('createRegistration', () => {
    const dto = {
      exam_period_id: 'p1',
      course_registration_id: 'cr1',
    };

    beforeEach(() => {
      jest.useFakeTimers({ now: new Date('2026-05-08T00:00:00.000Z') });
      prisma.tenants.findFirst.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
    });

    afterEach(() => jest.useRealTimers());

    it('FR-005: refuses a stale period version without creating a registration', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({
        ...OPEN_PERIOD,
        version: 2,
      });

      await expect(
        service.createRegistration(context, {
          ...dto,
          expected_period_version: 1,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(
        prisma.university_exam_registrations.create,
      ).not.toHaveBeenCalled();
    });

    it('FR-005: stamps the current period version and clock provenance', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({
        ...OPEN_PERIOD,
        version: 2,
      });
      prisma.university_exam_registrations.create.mockResolvedValue({
        id: 'r3',
      });

      await service.createRegistration(context, {
        ...dto,
        expected_period_version: 2,
      });

      expect(prisma.tenants.findFirst).toHaveBeenCalledWith({
        where: { id: TENANT },
        select: { timezone: true },
      });
      const { data } =
        prisma.university_exam_registrations.create.mock.calls[0][0];
      expect(data).toEqual(
        expect.objectContaining({
          period_version: 2,
          registered_at: data.registered_instant,
          registered_instant: expect.any(Date),
          registered_local_time: expect.any(Date),
          clock_timezone: 'Africa/Nairobi',
          calendar_id: 'gregorian',
          clock_source: 'server_utc',
        }),
      );
    });

    it('FR-003: refuses registration against a draft period', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({
        ...OPEN_PERIOD,
        status: 'draft',
      });

      await expect(
        service.createRegistration(context, dto),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(
        prisma.university_exam_registrations.create,
      ).not.toHaveBeenCalled();
    });

    it('FR-003: refuses registration once the window has closed', async () => {
      jest.setSystemTime(new Date('2026-05-15T00:00:00.000Z'));
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue(OPEN_PERIOD);

      await expect(
        service.createRegistration(context, dto),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(
        prisma.university_exam_registrations.create,
      ).not.toHaveBeenCalled();
    });

    it('rejects a duplicate registration', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue(OPEN_PERIOD);
      prisma.university_exam_registrations.create.mockRejectedValue(
        Object.assign(new Error('unique constraint'), { code: 'P2002' }),
      );

      await expect(
        service.createRegistration(context, dto),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.university_exam_registrations.create).toHaveBeenCalled();
    });

    it('throws NotFound when the exam period is in another tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue(null);

      await expect(
        service.createRegistration(context, dto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        prisma.university_exam_registrations.create,
      ).not.toHaveBeenCalled();
    });

    it('FR-004: starts every registration pending, never from a caller-set status', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue(OPEN_PERIOD);
      prisma.students.findFirst.mockResolvedValue({ id: 'stu-9' });
      prisma.university_exam_registrations.findFirst.mockResolvedValue(null);
      prisma.university_exam_registrations.create.mockResolvedValue({
        id: 'r2',
      });

      await service.createRegistration(context, {
        exam_period_id: 'p1',
        course_registration_id: 'cr1',
        student_id: 'stu-9',
      });

      expect(prisma.university_exam_registrations.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          student_id: 'stu-9',
          status: 'pending',
        }),
      });
    });

    // R16-01 (noted sibling): when a client supplies student_id, a foreign-tenant
    // id must 404 before the registration row is created.
    it('R16-01: rejects a foreign-tenant student_id and never creates', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue(OPEN_PERIOD);
      prisma.students.findFirst.mockResolvedValue(null); // foreign student

      await expect(
        service.createRegistration(context, {
          exam_period_id: 'p1',
          course_registration_id: 'cr1',
          student_id: 'foreign-stu',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-stu', tenant_id: TENANT, deleted_at: null },
        select: { id: true, organization_id: true },
      });
      expect(
        prisma.university_exam_registrations.create,
      ).not.toHaveBeenCalled();
    });

    it('creates a registration for the caller tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue(OPEN_PERIOD);
      prisma.university_exam_registrations.findFirst.mockResolvedValue(null);
      prisma.university_exam_registrations.create.mockResolvedValue({
        id: 'r1',
      });

      const result = await service.createRegistration(context, dto);

      expect(result).toEqual({ id: 'r1' });
      expect(prisma.university_exam_registrations.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          exam_period_id: 'p1',
          course_registration_id: 'cr1',
          status: 'pending',
        }),
      });
    });
  });

  describe('createTimetableEntry', () => {
    const dto = {
      exam_period_id: 'p1',
      course_offering_id: 'co1',
      exam_date: '2026-05-10',
      start_time: '09:00',
      end_time: '11:00',
    };

    it('creates a timetable entry scoped to the caller tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({ id: 'p1' });
      prisma.university_exam_timetable.create.mockResolvedValue({ id: 'tt1' });

      const result = await service.createTimetableEntry(context, dto);

      expect(result).toEqual({ id: 'tt1' });
      const call = prisma.university_exam_timetable.create.mock.calls[0][0];
      expect(call.data.tenant_id).toBe(TENANT);
      expect(call.data.start_time).toBeInstanceOf(Date);
    });

    it('throws NotFound when the period is in another tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue(null);
      await expect(
        service.createTimetableEntry(context, dto),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('validates the venue belongs to the tenant when exam_venue_id is set', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({ id: 'p1' });
      prisma.university_exam_venues.findFirst.mockResolvedValue({
        id: 'v1',
        capacity: 50,
        is_active: true,
      });
      prisma.tenants.findFirst.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      prisma.university_exam_venue_evidence.findMany.mockResolvedValue(
        ['accessibility', 'safety_inspection', 'power', 'equipment'].map(
          (evidence_kind) => ({ evidence_kind }),
        ),
      );
      prisma.university_exam_timetable.create.mockResolvedValue({ id: 'tt2' });

      const result = await service.createTimetableEntry(context, {
        ...dto,
        exam_venue_id: 'v1',
        start_time: '09:00:00',
      });

      expect(result).toEqual({ id: 'tt2' });
      expect(prisma.university_exam_venues.findFirst).toHaveBeenCalledWith({
        where: { id: 'v1', tenant_id: TENANT },
        select: { id: true, capacity: true, is_active: true },
      });
      const call = prisma.university_exam_timetable.create.mock.calls[0][0];
      expect(call.data.exam_venue_id).toBe('v1');
    });

    it('FR-009: refuses a timetable slot in a venue with no current safety evidence', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({ id: 'p1' });
      prisma.university_exam_venues.findFirst.mockResolvedValue({
        id: 'v1',
        capacity: 50,
        is_active: true,
      });
      prisma.tenants.findFirst.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      prisma.university_exam_venue_evidence.findMany.mockResolvedValue([]);

      await expect(
        service.createTimetableEntry(context, {
          ...dto,
          exam_venue_id: 'v1',
          start_time: '09:00:00',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.university_exam_timetable.create).not.toHaveBeenCalled();
    });

    it('throws NotFound when the supplied venue is in another tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({ id: 'p1' });
      prisma.university_exam_venues.findFirst.mockResolvedValue(null);

      await expect(
        service.createTimetableEntry(context, { ...dto, exam_venue_id: 'v9' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.university_exam_timetable.create).not.toHaveBeenCalled();
    });

    it('rejects a foreign-tenant course offering before deduplication or create', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({ id: 'p1' });
      prisma.course_offerings.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.createTimetableEntry(context, dto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.course_offerings.findFirst).toHaveBeenCalledWith({
        where: { id: 'co1', tenant_id: TENANT },
        select: { id: true },
      });
      expect(prisma.university_exam_timetable.findFirst).not.toHaveBeenCalled();
      expect(prisma.university_exam_timetable.create).not.toHaveBeenCalled();
    });

    // R86 business-logic: a slot whose end_time is at/before start_time is a
    // negative-duration exam and must be rejected before the create.
    it('R86: throws BadRequest when end_time is not after start_time (no create)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({ id: 'p1' });

      await expect(
        service.createTimetableEntry(context, {
          ...dto,
          start_time: '11:00',
          end_time: '09:00',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.course_offerings.findFirst).not.toHaveBeenCalled();
      expect(prisma.university_exam_timetable.create).not.toHaveBeenCalled();
    });

    // R122 idempotency: the unique index arbitrates a retry on the same
    // (tenant, period, course offering), and the loser returns the winner.
    it('FR-008: two components for one course and period both publish', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({ id: 'p1' });
      prisma.university_exam_components.findFirst.mockResolvedValue({
        id: 'c-paper-2',
      });
      prisma.university_exam_timetable.create.mockResolvedValue({ id: 'tt-2' });

      await service.createTimetableEntry(context, {
        ...dto,
        component_id: 'c-paper-2',
      });

      expect(prisma.university_exam_components.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'c-paper-2',
          tenant_id: TENANT,
          exam_period_id: 'p1',
          course_offering_id: 'co1',
        },
        select: { id: true },
      });
      expect(prisma.university_exam_timetable.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ component_id: 'c-paper-2' }),
      });
    });

    it('FR-008: a component from another period or offering is not found and nothing publishes', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({ id: 'p1' });
      prisma.university_exam_components.findFirst.mockResolvedValue(null);

      await expect(
        service.createTimetableEntry(context, {
          ...dto,
          component_id: 'c-other',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.university_exam_timetable.create).not.toHaveBeenCalled();
    });

    it('FR-001: refuses an oral sitting when only the written mode is approved', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({ id: 'p1' });

      await expect(
        service.createTimetableEntry(context, { ...dto, exam_mode: 'oral' }),
      ).rejects.toThrow(ConflictException);
      expect(prisma.university_exam_timetable.create).not.toHaveBeenCalled();
    });

    it('FR-001: refuses a sitting whose mode activation was withdrawn', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({ id: 'p1' });
      prisma.university_exam_mode_activations.findFirst.mockResolvedValue({
        exam_mode: 'written',
        status: 'withdrawn',
        activation_version: 2,
      });

      await expect(service.createTimetableEntry(context, dto)).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.university_exam_timetable.create).not.toHaveBeenCalled();
    });

    it('FR-001: records the approved mode on the slot and defaults to written', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({ id: 'p1' });
      prisma.university_exam_mode_activations.findFirst.mockImplementation(
        ({ where }: { where: { exam_mode: string } }) =>
          Promise.resolve({
            exam_mode: where.exam_mode,
            status: 'approved',
            activation_version: 1,
          }),
      );
      prisma.university_exam_timetable.create.mockResolvedValue({ id: 'tt2' });

      await service.createTimetableEntry(context, {
        ...dto,
        exam_mode: 'oral',
      });
      await service.createTimetableEntry(context, dto);

      const calls = prisma.university_exam_timetable.create.mock.calls;
      expect(calls[0][0].data.exam_mode).toBe('oral');
      expect(calls[1][0].data.exam_mode).toBe('written');
      expect(
        prisma.university_exam_mode_activations.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT, exam_mode: 'oral' },
        }),
      );
    });

    it('R122: returns the database winner after a natural-key race', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({ id: 'p1' });
      prisma.university_exam_timetable.create.mockRejectedValue(
        Object.assign(new Error('unique constraint'), { code: 'P2002' }),
      );
      prisma.university_exam_timetable.findFirst.mockResolvedValue({
        id: 'tt-existing',
      });

      const result = await service.createTimetableEntry(context, dto);

      expect(result).toEqual({ id: 'tt-existing' });
      expect(prisma.university_exam_timetable.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          exam_period_id: 'p1',
          course_offering_id: 'co1',
          component_id: null,
        },
      });
      expect(prisma.university_exam_timetable.create).toHaveBeenCalled();
    });

    it('does not disguise a unique error when the winning row is unavailable', async () => {
      const race = Object.assign(new Error('unique constraint'), {
        code: 'P2002',
      });
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_periods.findFirst.mockResolvedValue({ id: 'p1' });
      prisma.university_exam_timetable.create.mockRejectedValue(race);
      prisma.university_exam_timetable.findFirst.mockResolvedValue(null);

      await expect(service.createTimetableEntry(context, dto)).rejects.toBe(
        race,
      );
    });
  });
});
