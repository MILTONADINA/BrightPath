import { Test, TestingModule } from '@nestjs/testing';
import { AcademicTimetableInitService } from './academic-timetable-init.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AcademicTimetableInitService', () => {
  let service: AcademicTimetableInitService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    class_sections: { findMany: jest.fn(), groupBy: jest.fn() },
    student_enrollments: { groupBy: jest.fn() },
    program_courses: { findMany: jest.fn() },
    staff: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AcademicTimetableInitService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(AcademicTimetableInitService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns an empty payload when the caller has no tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

    const result = await service.initData('user-1', {});

    expect(result).toEqual({
      classSections: [],
      courses: [],
      teachers: [],
      rooms: [],
    });
    expect(mockPrisma.class_sections.findMany).not.toHaveBeenCalled();
  });

  it('maps sections/courses/teachers/rooms and tenant-scopes every query', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.class_sections.findMany.mockResolvedValueOnce([
      { id: 'cs-1', name: '1A', program_id: 'p-1' },
      { id: 'cs-2', name: '1B', program_id: null },
    ]);
    mockPrisma.class_sections.groupBy.mockResolvedValue([
      { room_number: 'R101' },
    ]);
    mockPrisma.student_enrollments.groupBy.mockResolvedValue([
      { class_section_id: 'cs-1', _count: { _all: 30 } },
    ]);
    mockPrisma.program_courses.findMany.mockResolvedValue([
      {
        program_id: 'p-1',
        courses: { id: 'co-1', course_name: 'Math', course_code: 'MATH' },
      },
    ]);
    mockPrisma.staff.findMany.mockResolvedValue([
      { profile_id: 'pr-1' },
      { profile_id: null },
    ]);

    const result = await service.initData('user-1', {
      schoolId: 'org-9',
      academicYearId: 'ay-9',
    });

    expect(result.classSections).toEqual([
      {
        id: 'cs-1',
        name: '1A',
        program_id: 'p-1',
        enrollments: [{ count: 30 }],
      },
      { id: 'cs-2', name: '1B', program_id: '', enrollments: [{ count: 0 }] },
    ]);
    expect(result.courses).toEqual([
      { id: 'co-1', name: 'Math', code: 'MATH', program_id: 'p-1' },
    ]);
    expect(result.teachers).toEqual([{ profile_id: 'pr-1' }]);
    expect(result.rooms).toEqual(['R101']);

    // sections scoped by tenant + academic year
    const sectionsArg = mockPrisma.class_sections.findMany.mock.calls[0][0];
    expect(sectionsArg.where).toEqual({
      tenant_id: 't-1',
      is_active: true,
      academic_year_id: 'ay-9',
    });
    // enrollment counts scoped by tenant, deleted_at null, academic year
    const groupArg = mockPrisma.student_enrollments.groupBy.mock.calls[0][0];
    expect(groupArg.where).toEqual({
      tenant_id: 't-1',
      deleted_at: null,
      academic_year_id: 'ay-9',
    });
    // courses filtered to tenant + active via relation
    const courseArg = mockPrisma.program_courses.findMany.mock.calls[0][0];
    expect(courseArg.where).toEqual({
      courses: { tenant_id: 't-1', is_active: true },
    });
    // staff scoped by tenant, deleted_at null, non-null profile, organization
    const staffArg = mockPrisma.staff.findMany.mock.calls[0][0];
    expect(staffArg.where).toEqual({
      tenant_id: 't-1',
      deleted_at: null,
      profile_id: { not: null },
      organization_id: 'org-9',
    });
    // rooms are de-duplicated in SQL before the final cap.
    const roomsArg = mockPrisma.class_sections.groupBy.mock.calls[0][0];
    expect(roomsArg.where).toEqual({
      tenant_id: 't-1',
      room_number: { not: null },
    });
    expect(roomsArg.by).toEqual(['room_number']);
    expect(roomsArg.take).toBe(1000);
  });

  it('omits the year and organization filters when the query is empty', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.class_sections.findMany.mockResolvedValueOnce([]);
    mockPrisma.class_sections.groupBy.mockResolvedValue([]);
    mockPrisma.student_enrollments.groupBy.mockResolvedValue([]);
    mockPrisma.program_courses.findMany.mockResolvedValue([]);
    mockPrisma.staff.findMany.mockResolvedValue([]);

    await service.initData('user-1', {});

    expect(mockPrisma.class_sections.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't-1',
      is_active: true,
    });
    expect(
      mockPrisma.student_enrollments.groupBy.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 't-1', deleted_at: null });
    expect(mockPrisma.staff.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't-1',
      deleted_at: null,
      profile_id: { not: null },
    });
  });

  it('INV-TRUTH-004 de-duplicates rooms before applying the final cap', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.class_sections.findMany
      .mockResolvedValueOnce([])
      // Old Prisma distinct+take behavior: the database prefix can contain
      // only duplicates, hiding a later unique room before client de-duplication.
      .mockResolvedValueOnce(
        Array.from({ length: 1000 }, () => ({ room_number: 'R000' })),
      );
    mockPrisma.class_sections.groupBy.mockResolvedValue(
      Array.from({ length: 1000 }, (_, index) => ({
        room_number: `R${String(index).padStart(3, '0')}`,
      })),
    );
    mockPrisma.student_enrollments.groupBy.mockResolvedValue([]);
    mockPrisma.program_courses.findMany.mockResolvedValue([]);
    mockPrisma.staff.findMany.mockResolvedValue([]);

    const result = await service.initData('user-1', {});

    expect(result.rooms).toHaveLength(1000);
    expect(result.rooms).toContain('R999');
    expect(mockPrisma.class_sections.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ by: ['room_number'], take: 1000 }),
    );
  });
});
