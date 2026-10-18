import { Test, TestingModule } from '@nestjs/testing';
import { TimetableStudentService } from './timetable-student.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TimetableStudentService', () => {
  let service: TimetableStudentService;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    students: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    student_enrollments: { findFirst: jest.fn() },
    timetables: { findFirst: jest.fn() },
    timetable_entries: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TimetableStudentService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(TimetableStudentService);
    prisma.students.findFirst.mockResolvedValue({ organization_id: 'org-1' });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'student', organization_id: 'org-1' },
    ]);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns [] when the user has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    const result = await service.getStudentSchedule('u1', 's1');
    expect(result).toEqual([]);
    expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
  });

  it('returns [] when the student has no current enrollment', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.student_enrollments.findFirst.mockResolvedValue(null);
    const result = await service.getStudentSchedule('u1', 's1');
    expect(result).toEqual([]);
    // enrollment query is tenant-scoped, soft-delete aware, status-filtered
    expect(prisma.student_enrollments.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        student_id: 's1',
        deleted_at: null,
        status: { in: ['enrolled', 'active'] },
        class_sections: {
          OR: [
            { classes: { organization_id: 'org-1' } },
            { programs: { organization_id: 'org-1' } },
          ],
        },
      },
      select: { class_section_id: true },
      orderBy: { enrollment_date: 'desc' },
    });
    expect(prisma.timetables.findFirst).not.toHaveBeenCalled();
  });

  it('returns [] when there is no active timetable', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.student_enrollments.findFirst.mockResolvedValue({
      class_section_id: 'cs1',
    });
    prisma.timetables.findFirst.mockResolvedValue(null);
    const result = await service.getStudentSchedule('u1', 's1');
    expect(result).toEqual([]);
    expect(prisma.timetables.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        organization_id: 'org-1',
        is_active: true,
      },
      select: { id: true },
    });
    expect(prisma.timetable_entries.findMany).not.toHaveBeenCalled();
  });

  it('returns the class-section entries from the active timetable', async () => {
    const rows = [{ id: 'te1' }];
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.student_enrollments.findFirst.mockResolvedValue({
      class_section_id: 'cs1',
    });
    prisma.timetables.findFirst.mockResolvedValue({ id: 'tt1' });
    prisma.timetable_entries.findMany.mockResolvedValue(rows);
    const result = await service.getStudentSchedule('u1', 's1');
    expect(result).toEqual(rows);
    const arg = prisma.timetable_entries.findMany.mock.calls[0][0];
    expect(arg.where).toEqual({
      tenant_id: 't1',
      timetable_id: 'tt1',
      class_section_id: 'cs1',
    });
    expect(arg.take).toBeLessThanOrEqual(1000);
  });
});
