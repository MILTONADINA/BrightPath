import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { UniversityExamVenuesService } from './university-exam-venues.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('UniversityExamVenuesService', () => {
  let service: UniversityExamVenuesService;

  const prisma = {
    profiles: { findUnique: jest.fn() },
    university_exam_venues: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    university_exam_timetable: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    university_exam_invigilators: { create: jest.fn(), findFirst: jest.fn() },
    // assignInvigilator wraps the duplicate-check + create in a $transaction;
    // the mock runs the callback synchronously against the same model mocks.
    $transaction: jest.fn((cb: (tx: typeof prisma) => unknown) => cb(prisma)),
  };

  const USER = 'user-1';
  const TENANT = 'tenant-1';
  const context = universityTestContext(TENANT, USER);

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityExamVenuesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(UniversityExamVenuesService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('listVenues', () => {
    it('scopes the venue list to the caller tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_venues.findMany.mockResolvedValue([]);

      await service.listVenues(context);

      expect(prisma.university_exam_venues.findMany).toHaveBeenCalledWith({
        where: { tenant_id: TENANT },
        orderBy: { venue_name: 'asc' },
        take: 100,
      });
    });

    it('uses the guard tenant without re-reading the mutable profile', async () => {
      prisma.university_exam_venues.findMany.mockResolvedValue([]);
      await service.listVenues(context);
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('createVenue', () => {
    it('creates a venue stamped with the caller tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_venues.create.mockResolvedValue({ id: 'v1' });

      const result = await service.createVenue(context, {
        venue_name: 'Main Hall',
        capacity: 200,
      });

      expect(result).toEqual({ id: 'v1' });
      expect(prisma.university_exam_venues.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          venue_name: 'Main Hall',
          capacity: 200,
          is_active: true,
        }),
      });
    });
  });

  describe('assignInvigilator', () => {
    const dto = {
      tertiary_exam_timetable_id: 'tt1',
      staff_id: 'st1',
    };

    it('assigns an invigilator after tenant-scoping the slot + staff', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_timetable.findFirst.mockResolvedValue({
        id: 'tt1',
      });
      prisma.staff.findFirst.mockResolvedValue({ id: 'st1' });
      prisma.university_exam_invigilators.findFirst.mockResolvedValue(null);
      prisma.university_exam_invigilators.create.mockResolvedValue({
        id: 'i1',
      });

      const result = await service.assignInvigilator(context, dto);

      expect(result).toEqual({ id: 'i1' });
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: { id: 'st1', tenant_id: TENANT },
        select: { id: true },
      });
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: 'st1',
          tenant_id: TENANT,
          deleted_at: null,
          employment_status: { in: ['active', 'probation', 'on_leave'] },
          OR: [
            { contract_end_date: null },
            { contract_end_date: { gte: expect.any(Date) } },
          ],
        }),
        select: { id: true },
      });
      expect(prisma.university_exam_invigilators.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          tertiary_exam_timetable_id: 'tt1',
          staff_id: 'st1',
        }),
      });
    });

    it('FR-011: an assignment whose staff contract has ended is refused with no write', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_timetable.findFirst.mockResolvedValue({
        id: 'tt1',
      });
      prisma.staff.findFirst
        .mockResolvedValueOnce({ id: 'st1' })
        .mockResolvedValueOnce(null);

      await expect(
        service.assignInvigilator(context, dto),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.university_exam_invigilators.create).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects a duplicate assignment', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_timetable.findFirst.mockResolvedValue({
        id: 'tt1',
      });
      prisma.staff.findFirst.mockResolvedValue({ id: 'st1' });
      prisma.university_exam_invigilators.findFirst.mockResolvedValue({
        id: 'dup',
      });

      await expect(
        service.assignInvigilator(context, dto),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.university_exam_invigilators.create).not.toHaveBeenCalled();
    });

    it('maps a P2002 race on create to the same Conflict (owner-gated index)', async () => {
      // The findFirst pre-check passes (no existing row at read time), but a
      // concurrent assign already inserted, so the unique index rejects this
      // create with P2002. It must surface as the SAME ConflictException, not a
      // raw 500.
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_timetable.findFirst.mockResolvedValue({
        id: 'tt1',
      });
      prisma.staff.findFirst.mockResolvedValue({ id: 'st1' });
      prisma.university_exam_invigilators.findFirst.mockResolvedValue(null);
      prisma.university_exam_invigilators.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      await expect(
        service.assignInvigilator(context, dto),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.university_exam_invigilators.create).toHaveBeenCalled();
    });

    it('rethrows non-P2002 create errors unchanged', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_timetable.findFirst.mockResolvedValue({
        id: 'tt1',
      });
      prisma.staff.findFirst.mockResolvedValue({ id: 'st1' });
      prisma.university_exam_invigilators.findFirst.mockResolvedValue(null);
      const boom = new Error('db down');
      prisma.university_exam_invigilators.create.mockRejectedValue(boom);

      await expect(service.assignInvigilator(context, dto)).rejects.toBe(boom);
    });

    it('throws NotFound when the slot is in another tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_timetable.findFirst.mockResolvedValue(null);

      await expect(
        service.assignInvigilator(context, dto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    });

    it('throws NotFound when the staff member is in another tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_timetable.findFirst.mockResolvedValue({
        id: 'tt1',
      });
      prisma.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.assignInvigilator(context, dto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        prisma.university_exam_invigilators.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('validates the supplied venue belongs to the tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_timetable.findFirst.mockResolvedValue({
        id: 'tt1',
      });
      prisma.staff.findFirst.mockResolvedValue({ id: 'st1' });
      prisma.university_exam_venues.findFirst.mockResolvedValue({ id: 'v1' });
      prisma.university_exam_invigilators.findFirst.mockResolvedValue(null);
      prisma.university_exam_invigilators.create.mockResolvedValue({
        id: 'i2',
      });

      const result = await service.assignInvigilator(context, {
        ...dto,
        exam_venue_id: 'v1',
      });

      expect(result).toEqual({ id: 'i2' });
      expect(prisma.university_exam_venues.findFirst).toHaveBeenCalledWith({
        where: { id: 'v1', tenant_id: TENANT },
        select: { id: true },
      });
      const call = prisma.university_exam_invigilators.create.mock.calls[0][0];
      expect(call.data.exam_venue_id).toBe('v1');
    });

    it('throws NotFound when the supplied venue is in another tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      prisma.university_exam_timetable.findFirst.mockResolvedValue({
        id: 'tt1',
      });
      prisma.staff.findFirst.mockResolvedValue({ id: 'st1' });
      prisma.university_exam_venues.findFirst.mockResolvedValue(null);

      await expect(
        service.assignInvigilator(context, { ...dto, exam_venue_id: 'v9' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        prisma.university_exam_invigilators.findFirst,
      ).not.toHaveBeenCalled();
    });
  });
});
