import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { ExamTimetableSlotsService } from './exam-timetable-slots.service';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateExamSlotDto } from './dto/exam-timetable-slots.dto';

describe('ExamTimetableSlotsService', () => {
  let service: ExamTimetableSlotsService;

  const prisma = {
    profiles: { findUnique: jest.fn() },
    terms: { findFirst: jest.fn() },
    courses: { findFirst: jest.fn(), findMany: jest.fn() },
    // WRONG-SOURCE TRAP (F0760): `exam_timetable_slots.course_id` has a live FK
    // to courses(id) (20260610190200_wave_d_university.sql:245), so the service
    // must never read `subjects` here. These mocks are deliberately populated
    // with tagged values a courses-based assertion can never match, so a revert
    // to the subjects lookup fails on an assertion instead of crashing.
    subjects: {
      findFirst: jest.fn().mockResolvedValue({ id: 'WRONG-SOURCE-subject' }),
      findMany: jest
        .fn()
        .mockResolvedValue([
          { id: 'subj-1', code: 'WRONG-SRC', name: 'Wrong Source Subject' },
        ]),
    },
    staff: { findFirst: jest.fn() },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }),
      findMany: jest.fn(),
    },
    exam_timetable_slots: {
      create: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
      callback(prisma),
    ),
  };

  const USER = 'user-1';
  const TENANT = 'tenant-1';
  const SLOT = '00000000-0000-0000-0000-000000000099';
  // SEC-009: a caller holding exactly one school (org-1).
  const SCOPE = { tenantWide: false, organizationIds: ['org-1'] };
  const IN_SCHOOL = { organization_id: { in: ['org-1'] } };

  const createDto = {
    term_id: '00000000-0000-0000-0000-000000000001',
    course_id: '00000000-0000-0000-0000-000000000002',
    exam_date: '2026-06-01',
    start_time: '09:00',
    end_time: '11:00',
    venue: 'Hall A',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExamTimetableSlotsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(ExamTimetableSlotsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
    // clearAllMocks wipes the trap's default resolutions; re-arm them so the
    // "wrong source still answers" property holds for every test.
    prisma.courses.findFirst.mockResolvedValue({ id: 'WRONG-SOURCE-subject' });
    prisma.subjects.findMany.mockResolvedValue([
      { id: 'subj-1', code: 'WRONG-SRC', name: 'Wrong Source Subject' },
    ]);
    prisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
  });

  describe('list', () => {
    it('scopes to the caller tenant and excludes soft-deleted rows', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.terms.findFirst.mockResolvedValue({ id: 't1' });
      prisma.exam_timetable_slots.findMany.mockResolvedValue([]);

      await service.list(USER, { term_id: 't1' }, SCOPE);

      expect(prisma.exam_timetable_slots.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          deleted_at: null,
          term_id: 't1',
          ...IN_SCHOOL,
        },
        orderBy: [{ exam_date: 'asc' }, { start_time: 'asc' }],
        take: 100,
      });
    });

    it('normalizes @db.Time reads to "HH:mm" (fixes NaN duration + time input)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.exam_timetable_slots.findMany.mockResolvedValue([
        {
          id: SLOT,
          venue: 'Hall A',
          start_time: new Date('1970-01-01T09:00:00Z'),
          end_time: new Date('1970-01-01T11:30:00Z'),
        },
        { id: 'slot-2', venue: null, start_time: null, end_time: null },
      ]);

      const rows = await service.list(USER, {}, SCOPE);

      expect(rows[0].start_time).toBe('09:00');
      expect(rows[0].end_time).toBe('11:30');
      // other fields pass through untouched
      expect(rows[0].venue).toBe('Hall A');
      // null Time columns stay null (no crash)
      expect(rows[1].start_time).toBeNull();
      expect(rows[1].end_time).toBeNull();
    });

    it('F0760: enriches each slot from COURSES, never from subjects', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.exam_timetable_slots.findMany.mockResolvedValue([
        { id: SLOT, course_id: 'subj-1', start_time: null, end_time: null },
        { id: 'slot-2', course_id: null, start_time: null, end_time: null },
      ]);
      // Same id resolves in BOTH tables; only the courses row is correct. The
      // subjects trap answers with code 'WRONG-SRC' (see mock above).
      prisma.courses.findMany.mockResolvedValue([
        { id: 'subj-1', course_code: 'MATH', course_name: 'Mathematics' },
      ]);

      const rows = await service.list(USER, {}, SCOPE);

      expect(rows).toHaveLength(2);
      // course_id references courses — batch-fetch by distinct non-null ids only.
      expect(prisma.courses.findMany).toHaveBeenCalledWith({
        where: { id: { in: ['subj-1'] }, tenant_id: TENANT },
        select: { id: true, course_code: true, course_name: true },
      });
      expect(prisma.subjects.findMany).not.toHaveBeenCalled();
      expect(rows[0].courses).toEqual({ code: 'MATH', name: 'Mathematics' });
      // a slot with no (or unmatched) course_id resolves to null, not undefined.
      expect(rows[1].courses).toBeNull();
    });
  });

  describe('create', () => {
    it('FR-014 never takes the required leaf from a forged client field', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.terms.findFirst.mockResolvedValue({ id: createDto.term_id });
      prisma.courses.findFirst.mockResolvedValue({ id: createDto.course_id });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue(null);
      prisma.exam_timetable_slots.create.mockResolvedValue({
        id: 'scoped-slot',
      });
      const forged = { ...createDto, organization_id: 'foreign-school' };

      await service.create(USER, forged, SCOPE, []);

      expect(prisma.exam_timetable_slots.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: 'org-1',
        }),
      });
    });

    it('creates a slot for the caller tenant after FK checks', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.terms.findFirst.mockResolvedValue({ id: createDto.term_id });
      prisma.courses.findFirst.mockResolvedValue({ id: createDto.course_id });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue(null);
      prisma.exam_timetable_slots.create.mockResolvedValue({ id: 'slot-1' });

      const result = await service.create(USER, createDto, SCOPE, []);

      expect(result).toEqual({ id: 'slot-1' });
      const call = prisma.exam_timetable_slots.create.mock.calls[0][0];
      expect(call.data.tenant_id).toBe(TENANT);
      expect(call.data.organization_id).toBe('org-1');
      expect(call.data.start_time).toBeInstanceOf(Date);
      expect(call.data.venue).toBe('Hall A');
    });

    it('throws BadRequest when caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.create(USER, createDto, SCOPE, []),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.exam_timetable_slots.create).not.toHaveBeenCalled();
    });

    it('throws NotFound when the course is in another tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.terms.findFirst.mockResolvedValue({ id: createDto.term_id });
      prisma.courses.findFirst.mockResolvedValue(null);
      await expect(
        service.create(USER, createDto, SCOPE, []),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.exam_timetable_slots.create).not.toHaveBeenCalled();
    });

    // ===== F0760 =====
    // exam_timetable_slots.course_id REFERENCES public.courses(id) in the live
    // schema. Validating the id against `subjects` accepted a subject uuid that
    // Postgres then rejected on INSERT (FK violation -> no slot, 5xx). The
    // guard must read courses, so a subject-only id is refused BEFORE the write.
    it('R-F0760-create-rejects-subject-id: a subject-only id never reaches the insert', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.terms.findFirst.mockResolvedValue({ id: createDto.term_id });
      // The id exists in subjects (trap default) but NOT in courses.
      prisma.courses.findFirst.mockResolvedValue(null);

      await expect(service.create(USER, createDto, SCOPE, [])).rejects.toThrow(
        'Course not found for this tenant',
      );
      expect(prisma.exam_timetable_slots.create).not.toHaveBeenCalled();
      expect(prisma.exam_timetable_slots.findFirst).not.toHaveBeenCalled();
    });

    it('R-F0760-create-checks-courses-table: the FK guard queries courses, tenant-scoped', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.terms.findFirst.mockResolvedValue({ id: createDto.term_id });
      prisma.courses.findFirst.mockResolvedValue({ id: createDto.course_id });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue(null);
      prisma.exam_timetable_slots.create.mockResolvedValue({ id: 'slot-1' });

      await service.create(USER, createDto, SCOPE, []);

      expect(prisma.courses.findFirst).toHaveBeenCalledWith({
        where: { id: createDto.course_id, tenant_id: TENANT },
        select: { id: true },
      });
      expect(prisma.subjects.findFirst).not.toHaveBeenCalled();
    });

    it('throws NotFound when the term is in another tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.terms.findFirst.mockResolvedValue(null);
      await expect(
        service.create(USER, createDto, SCOPE, []),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.courses.findFirst).not.toHaveBeenCalled();
      expect(prisma.exam_timetable_slots.create).not.toHaveBeenCalled();
    });

    it('throws NotFound when the invigilator is in another tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.terms.findFirst.mockResolvedValue({ id: createDto.term_id });
      prisma.courses.findFirst.mockResolvedValue({ id: createDto.course_id });
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.create(
          USER,
          { ...createDto, invigilator_id: 'inv-x' },
          SCOPE,
          [],
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.exam_timetable_slots.create).not.toHaveBeenCalled();
    });

    it('dedups a double-submit on the full natural key and skips create', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.terms.findFirst.mockResolvedValue({ id: createDto.term_id });
      prisma.courses.findFirst.mockResolvedValue({ id: createDto.course_id });
      const prior = { id: 'slot-existing' };
      prisma.exam_timetable_slots.findFirst.mockResolvedValue(prior);

      const result = await service.create(USER, createDto, SCOPE, []);

      expect(result).toBe(prior);
      const where =
        prisma.exam_timetable_slots.findFirst.mock.calls[0][0].where;
      expect(where).toMatchObject({
        tenant_id: TENANT,
        organization_id: 'org-1',
        term_id: createDto.term_id,
        course_id: createDto.course_id,
        venue: 'Hall A',
        deleted_at: null,
      });
      expect(where.exam_date).toBeInstanceOf(Date);
      expect(where.start_time).toBeInstanceOf(Date);
      expect(prisma.exam_timetable_slots.create).not.toHaveBeenCalled();
    });

    it('R-update-invariant: rejects end_time <= start_time on create (4xx, no write)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.terms.findFirst.mockResolvedValue({ id: createDto.term_id });
      prisma.courses.findFirst.mockResolvedValue({ id: createDto.course_id });

      await expect(
        service.create(
          USER,
          {
            ...createDto,
            start_time: '11:00',
            end_time: '09:00',
          },
          SCOPE,
          [],
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.exam_timetable_slots.create).not.toHaveBeenCalled();
    });

    it('defaults venue/invigilator to null when omitted', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.terms.findFirst.mockResolvedValue({ id: createDto.term_id });
      prisma.courses.findFirst.mockResolvedValue({ id: createDto.course_id });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue(null);
      prisma.exam_timetable_slots.create.mockResolvedValue({ id: 'slot-2' });

      const { venue: _venue, ...noVenue } = createDto;
      await service.create(USER, noVenue, SCOPE, []);

      const call = prisma.exam_timetable_slots.create.mock.calls[0][0];
      expect(call.data.venue).toBeNull();
      expect(call.data.invigilator_id).toBeNull();
    });
  });

  describe('update', () => {
    it('updates only an in-tenant slot (guards IDOR)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue({ id: SLOT });
      prisma.exam_timetable_slots.update.mockResolvedValue({ id: SLOT });

      await service.update(USER, SLOT, { venue: 'Hall B' }, SCOPE);

      expect(prisma.exam_timetable_slots.findFirst).toHaveBeenCalledWith({
        where: { id: SLOT, tenant_id: TENANT, deleted_at: null, ...IN_SCHOOL },
        select: {
          id: true,
          start_time: true,
          end_time: true,
          organization_id: true,
        },
      });
      expect(prisma.exam_timetable_slots.update).toHaveBeenCalledWith({
        where: {
          id: SLOT,
          tenant_id: TENANT,
          deleted_at: null,
          AND: [IN_SCHOOL],
        },
        data: { venue: 'Hall B' },
      });
    });

    it('throws NotFound when the slot belongs to another tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue(null);
      await expect(
        service.update(USER, SLOT, { venue: 'x' }, SCOPE),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.exam_timetable_slots.update).not.toHaveBeenCalled();
    });

    it('re-validates a changed term and rejects a cross-tenant term', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue({ id: SLOT });
      prisma.terms.findFirst.mockResolvedValue(null);

      await expect(
        service.update(USER, SLOT, { term_id: 'new-term' }, SCOPE),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.exam_timetable_slots.update).not.toHaveBeenCalled();
    });

    it('re-validates a changed course and rejects a cross-tenant course', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue({ id: SLOT });
      prisma.courses.findFirst.mockResolvedValue(null);

      await expect(
        service.update(USER, SLOT, { course_id: 'new-course' }, SCOPE),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.exam_timetable_slots.update).not.toHaveBeenCalled();
    });

    it('R-F0760-update-rejects-subject-id: a PATCH to a subject-only id is refused', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue({ id: SLOT });
      // Exists in subjects (trap default), absent from courses.
      prisma.courses.findFirst.mockResolvedValue(null);

      await expect(
        service.update(USER, SLOT, { course_id: 'subj-1' }, SCOPE),
      ).rejects.toThrow('Course not found for this tenant');
      expect(prisma.courses.findFirst).toHaveBeenCalledWith({
        where: { id: 'subj-1', tenant_id: TENANT },
        select: { id: true },
      });
      expect(prisma.exam_timetable_slots.update).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant invigilator on update (no write)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue({ id: SLOT });
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.update(USER, SLOT, { invigilator_id: 'inv-x' }, SCOPE),
      ).rejects.toThrow('Invigilator not found');
      expect(prisma.exam_timetable_slots.update).not.toHaveBeenCalled();
    });

    it('maps every supplied field into the update payload', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue({ id: SLOT });
      prisma.terms.findFirst.mockResolvedValue({ id: 'new-term' });
      prisma.courses.findFirst.mockResolvedValue({ id: 'new-course' });
      prisma.staff.findFirst.mockResolvedValue({ id: 'inv-1' });
      prisma.exam_timetable_slots.update.mockResolvedValue({ id: SLOT });

      await service.update(
        USER,
        SLOT,
        {
          term_id: 'new-term',
          course_id: 'new-course',
          exam_date: '2026-07-01',
          start_time: '08:00',
          end_time: '10:00:00',
          venue: '  Hall C  ',
          invigilator_id: 'inv-1',
        },
        SCOPE,
      );

      const data = prisma.exam_timetable_slots.update.mock.calls[0][0].data;
      expect(data.term_id).toBe('new-term');
      expect(data.course_id).toBe('new-course');
      expect(data.exam_date).toBeInstanceOf(Date);
      expect(data.start_time).toBeInstanceOf(Date);
      expect(data.end_time).toBeInstanceOf(Date);
      expect(data.venue).toBe('Hall C');
      expect(data.invigilator_id).toBe('inv-1');
    });

    it('R-update-invariant: rejects a PATCH whose end_time <= start_time (4xx, no write)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue({
        id: SLOT,
        start_time: new Date('1970-01-01T08:00:00Z'),
        end_time: new Date('1970-01-01T10:00:00Z'),
      });

      await expect(
        service.update(USER, SLOT, { end_time: '07:00' }, SCOPE),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.exam_timetable_slots.update).not.toHaveBeenCalled();
    });

    it('R-update-invariant: rejects a PATCH start_time pushed past existing end_time', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue({
        id: SLOT,
        start_time: new Date('1970-01-01T08:00:00Z'),
        end_time: new Date('1970-01-01T10:00:00Z'),
      });

      await expect(
        service.update(USER, SLOT, { start_time: '11:00' }, SCOPE),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.exam_timetable_slots.update).not.toHaveBeenCalled();
    });

    it('nulls venue and invigilator when explicitly cleared', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue({ id: SLOT });
      prisma.exam_timetable_slots.update.mockResolvedValue({ id: SLOT });

      await service.update(
        USER,
        SLOT,
        Object.assign(new UpdateExamSlotDto(), {
          venue: undefined,
          invigilator_id: null,
        }),
        SCOPE,
      );

      const data = prisma.exam_timetable_slots.update.mock.calls[0][0].data;
      // invigilator_id explicitly null -> stays null in payload.
      expect(data.invigilator_id).toBeNull();
    });
  });

  describe('remove', () => {
    it('soft-deletes an in-tenant slot', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue({ id: SLOT });
      prisma.exam_timetable_slots.update.mockResolvedValue({ id: SLOT });

      const result = await service.remove(USER, SLOT, SCOPE);

      expect(result).toEqual({ success: true });
      const call = prisma.exam_timetable_slots.update.mock.calls[0][0];
      expect(call.where).toEqual({
        id: SLOT,
        tenant_id: TENANT,
        deleted_at: null,
        AND: [IN_SCHOOL],
      });
      expect(call.data.deleted_at).toBeInstanceOf(Date);
    });

    it('throws NotFound for a slot in another tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.exam_timetable_slots.findFirst.mockResolvedValue(null);
      await expect(service.remove(USER, SLOT, SCOPE)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.exam_timetable_slots.update).not.toHaveBeenCalled();
    });
  });
});
