import { Test, TestingModule } from '@nestjs/testing';
import { UniversityExamInvigilatorsReadService } from './university-exam-invigilators-read.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('UniversityExamInvigilatorsReadService', () => {
  let service: UniversityExamInvigilatorsReadService;
  let prisma: any;
  const context = universityTestContext('t1', 'u1');

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      university_exam_invigilators: { findMany: jest.fn() },
      staff: { findMany: jest.fn() },
      university_exam_venues: { findMany: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityExamInvigilatorsReadService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(UniversityExamInvigilatorsReadService);
  });

  afterEach(() => jest.clearAllMocks());

  it('lists tenant invigilators enriched with staff + venue names', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.university_exam_invigilators.findMany.mockResolvedValue([
      {
        id: 'i1',
        tenant_id: 't1',
        tertiary_exam_timetable_id: 'tt1',
        staff_id: 'st1',
        exam_venue_id: 'v1',
        created_at: new Date('2026-01-01'),
        updated_at: new Date('2026-01-02'),
      },
    ]);
    prisma.staff.findMany.mockResolvedValue([
      { id: 'st1', profiles: { full_name: 'Jane Doe' } },
    ]);
    prisma.university_exam_venues.findMany.mockResolvedValue([
      { id: 'v1', venue_name: 'Hall A' },
    ]);

    const result = await service.listInvigilators(context, 'tt1');

    expect(prisma.university_exam_invigilators.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't1', tertiary_exam_timetable_id: 'tt1' },
      }),
    );
    expect(result).toEqual([
      expect.objectContaining({
        id: 'i1',
        staff_name: 'Jane Doe',
        venue_name: 'Hall A',
      }),
    ]);
  });

  it('WIRE-INVIGILATOR-STATES filters by lifecycle state and returns the version', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.university_exam_invigilators.findMany.mockResolvedValue([
      {
        id: 'i3',
        tenant_id: 't1',
        tertiary_exam_timetable_id: 'tt1',
        staff_id: null,
        exam_venue_id: null,
        lifecycle_status: 'confirmed',
        lifecycle_version: 3,
        created_at: new Date('2026-01-01'),
        updated_at: new Date('2026-01-02'),
      },
    ]);

    const result = await service.listInvigilators(context, 'tt1', 'confirmed');

    expect(prisma.university_exam_invigilators.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't1',
          tertiary_exam_timetable_id: 'tt1',
          lifecycle_status: 'confirmed',
        },
        take: 100,
      }),
    );
    expect(result).toEqual([
      expect.objectContaining({
        id: 'i3',
        lifecycle_status: 'confirmed',
        lifecycle_version: 3,
      }),
    ]);
  });

  it('scopes by tenant only when no timetableId filter is given', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.university_exam_invigilators.findMany.mockResolvedValue([]);

    const result = await service.listInvigilators(context);

    expect(prisma.university_exam_invigilators.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 't1' } }),
    );
    expect(result).toEqual([]);
    // No staff/venue lookups when there are no rows.
    expect(prisma.staff.findMany).not.toHaveBeenCalled();
    expect(prisma.university_exam_venues.findMany).not.toHaveBeenCalled();
  });

  it('nulls staff/venue names for rows with no staff or venue id', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.university_exam_invigilators.findMany.mockResolvedValue([
      {
        id: 'i2',
        tenant_id: 't1',
        tertiary_exam_timetable_id: null,
        staff_id: null,
        exam_venue_id: null,
        created_at: new Date('2026-01-01'),
        updated_at: new Date('2026-01-02'),
      },
    ]);

    const result = await service.listInvigilators(context);

    // No ids to enrich -> staff/venue lookups skipped, names null.
    expect(prisma.staff.findMany).not.toHaveBeenCalled();
    expect(prisma.university_exam_venues.findMany).not.toHaveBeenCalled();
    expect(result[0]).toMatchObject({ staff_name: null, venue_name: null });
  });

  it('handles a staff row with no linked profile and an unresolved venue', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.university_exam_invigilators.findMany.mockResolvedValue([
      {
        id: 'i3',
        tenant_id: 't1',
        tertiary_exam_timetable_id: 'tt1',
        staff_id: 'st9',
        exam_venue_id: 'v9',
        created_at: new Date('2026-01-01'),
        updated_at: new Date('2026-01-02'),
      },
    ]);
    // staff exists but profiles is null -> full_name falls back to null.
    prisma.staff.findMany.mockResolvedValue([{ id: 'st9', profiles: null }]);
    // venue list does not include v9 -> map miss -> null.
    prisma.university_exam_venues.findMany.mockResolvedValue([]);

    const result = await service.listInvigilators(context);

    expect(result[0]).toMatchObject({ staff_name: null, venue_name: null });
  });

  it('uses the guard tenant without re-reading the mutable profile', async () => {
    prisma.university_exam_invigilators.findMany.mockResolvedValue([]);
    await service.listInvigilators(context);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });
});
