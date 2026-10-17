import { Test, TestingModule } from '@nestjs/testing';
import { TeacherWidgetsService } from './teacher-widgets.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TeacherWidgetsService', () => {
  let service: TeacherWidgetsService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    staff: { findFirst: jest.fn() },
    tenants: { findUnique: jest.fn() },
    timetable_entries: { findMany: jest.fn() },
    grades: { groupBy: jest.fn() },
    lms_assignments: { findMany: jest.fn() },
    assignment_submissions: { groupBy: jest.fn() },
  };

  const withContext = (tenant: string | null, staffId: string | null) => {
    mockPrisma.profiles.findUnique.mockResolvedValue(
      tenant === null ? null : { tenant_id: tenant },
    );
    mockPrisma.staff.findFirst.mockResolvedValue(
      staffId === null ? null : { id: staffId },
    );
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TeacherWidgetsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(TeacherWidgetsService);
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  describe('classPerformance', () => {
    it('returns [] when the caller has no tenant', async () => {
      withContext(null, null);
      expect(await service.classPerformance('u1')).toEqual([]);
      expect(mockPrisma.timetable_entries.findMany).not.toHaveBeenCalled();
    });

    it('returns [] when the caller has no staff record', async () => {
      withContext('t1', null);
      expect(await service.classPerformance('u1')).toEqual([]);
    });

    it('returns [] when the teacher has no sections', async () => {
      withContext('t1', 's1');
      mockPrisma.timetable_entries.findMany.mockResolvedValue([]);
      expect(await service.classPerformance('u1')).toEqual([]);
      expect(mockPrisma.grades.groupBy).not.toHaveBeenCalled();
    });

    it('maps average + roster + trend per section', async () => {
      withContext('t1', 's1');
      mockPrisma.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'cs1',
          class_sections: {
            name: 'Form 1A',
            _count: { student_enrollments: 30 },
          },
        },
        {
          class_section_id: 'cs2',
          class_sections: {
            name: 'Form 1B',
            _count: { student_enrollments: 12 },
          },
        },
      ]);
      mockPrisma.grades.groupBy.mockResolvedValue([
        { class_section_id: 'cs1', _avg: { percentage: 72.5 } },
        { class_section_id: 'cs2', _avg: { percentage: 40 } },
      ]);
      const r = await service.classPerformance('u1');
      expect(r).toEqual([
        { name: 'Form 1A', students: 30, average: 72.5, trend: 'up' },
        { name: 'Form 1B', students: 12, average: 40, trend: 'down' },
      ]);
      expect(mockPrisma.grades.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deleted_at: null,
            tenant_id: 't1',
            class_section_id: { in: ['cs1', 'cs2'] },
          },
        }),
      );
    });

    it('INV-TRUTH-004 de-duplicates the complete timetable after a duplicate prefix', async () => {
      withContext('t1', 's1');
      const repeated = {
        class_section_id: 'cs1',
        class_sections: {
          name: 'Form 1A',
          _count: { student_enrollments: 30 },
        },
      };
      const rawRows = [
        ...Array.from({ length: 100 }, () => repeated),
        {
          class_section_id: 'cs-after-prefix',
          class_sections: {
            name: 'Form 1B',
            _count: { student_enrollments: 12 },
          },
        },
      ];
      mockPrisma.timetable_entries.findMany.mockImplementation(async (args) => {
        // Prisma applies native distinct in JS after the raw query take.
        const fetched = args.take ? rawRows.slice(0, args.take) : rawRows;
        const seen = new Set<string>();
        return fetched.filter((row) => {
          if (seen.has(row.class_section_id)) return false;
          seen.add(row.class_section_id);
          return true;
        });
      });
      mockPrisma.grades.groupBy.mockResolvedValue([]);

      const result = await service.classPerformance('u1');

      expect(result.map((section) => section.name)).toEqual([
        'Form 1A',
        'Form 1B',
      ]);
      expect(
        mockPrisma.timetable_entries.findMany.mock.calls[0][0],
      ).not.toHaveProperty('take');
    });

    it('defaults missing average to 0 (trend down)', async () => {
      withContext('t1', 's1');
      mockPrisma.timetable_entries.findMany.mockResolvedValue([
        {
          class_section_id: 'cs1',
          class_sections: { name: 'X', _count: { student_enrollments: 0 } },
        },
      ]);
      mockPrisma.grades.groupBy.mockResolvedValue([]);
      const r = await service.classPerformance('u1');
      expect(r).toEqual([
        { name: 'X', students: 0, average: 0, trend: 'down' },
      ]);
    });

    it('tolerates a null class_sections relation', async () => {
      withContext('t1', 's1');
      mockPrisma.timetable_entries.findMany.mockResolvedValue([
        { class_section_id: 'cs1', class_sections: null },
      ]);
      mockPrisma.grades.groupBy.mockResolvedValue([]);
      const r = await service.classPerformance('u1');
      expect(r).toEqual([{ name: '', students: 0, average: 0, trend: 'down' }]);
    });
  });

  describe('gradingTasks', () => {
    it('returns [] with no context', async () => {
      withContext(null, null);
      expect(await service.gradingTasks('u1')).toEqual([]);
    });

    it('returns [] when there are no assignments', async () => {
      withContext('t1', 's1');
      mockPrisma.lms_assignments.findMany.mockResolvedValue([]);
      expect(await service.gradingTasks('u1')).toEqual([]);
      expect(mockPrisma.assignment_submissions.groupBy).not.toHaveBeenCalled();
    });

    it('aggregates submission counts for pending assignments', async () => {
      withContext('t1', 's1');
      const due = new Date('2026-03-01T09:00:00.000Z');
      mockPrisma.lms_assignments.findMany.mockResolvedValue([
        {
          id: 'a1',
          title: 'Essay',
          due_date: due,
          classes: { name: 'Form 1A' },
          subjects: { name: 'English' },
        },
      ]);
      mockPrisma.assignment_submissions.groupBy.mockResolvedValue([
        { assignment_id: 'a1', status: 'submitted', _count: { _all: 3 } },
        { assignment_id: 'a1', status: 'late', _count: { _all: 1 } },
        { assignment_id: 'a1', status: 'graded', _count: { _all: 2 } },
      ]);
      const r = await service.gradingTasks('u1');
      expect(r).toEqual([
        {
          id: 'a1',
          assessment: 'Essay',
          class: 'Form 1A',
          subject: 'English',
          submitted: 6,
          total: 6,
          pending: 4,
          deadline: due.toISOString(),
        },
      ]);
    });

    it('INV-TRUTH-004 qualifies pending tasks before the assignment cap', async () => {
      withContext('t1', 's1');
      mockPrisma.lms_assignments.findMany.mockImplementationOnce(
        async (args) =>
          args.where.assignment_submissions?.some
            ? [
                {
                  id: 'pending-after-page',
                  title: 'Late work',
                  due_date: null,
                  classes: null,
                  subjects: null,
                },
              ]
            : Array.from({ length: 100 }, (_, index) => ({
                id: `graded-${index}`,
                title: 'Already graded',
                due_date: null,
                classes: null,
                subjects: null,
              })),
      );
      mockPrisma.assignment_submissions.groupBy.mockResolvedValue([
        {
          assignment_id: 'pending-after-page',
          status: 'submitted',
          _count: { _all: 1 },
        },
      ]);

      const result = await service.gradingTasks('u1');

      expect(result.map((task) => task.id)).toEqual(['pending-after-page']);
    });

    it('returns zero counts if a qualifying submission disappears concurrently', async () => {
      withContext('t1', 's1');
      mockPrisma.lms_assignments.findMany.mockResolvedValue([
        {
          id: 'a1',
          title: 'New',
          due_date: null,
          classes: null,
          subjects: null,
        },
      ]);
      mockPrisma.assignment_submissions.groupBy.mockResolvedValue([]);
      expect(await service.gradingTasks('u1')).toEqual([
        expect.objectContaining({ id: 'a1', pending: 0, total: 0 }),
      ]);
    });
  });

  describe('upcomingClasses', () => {
    it('returns [] with no context', async () => {
      withContext(null, null);
      expect(await service.upcomingClasses('u1')).toEqual([]);
    });

    it("returns today's entries with HH:mm times", async () => {
      withContext('t1', 's1');
      mockPrisma.tenants.findUnique.mockResolvedValue({ timezone: 'UTC' });
      mockPrisma.timetable_entries.findMany.mockResolvedValue([
        {
          id: 'e1',
          start_time: new Date('1970-01-01T09:00:00.000Z'),
          end_time: new Date('1970-01-01T10:30:00.000Z'),
          day_of_week: 'monday',
          room: 'R1',
          subjects: { name: 'Math' },
          class_sections: { name: 'Form 1A' },
        },
        {
          id: 'e2',
          start_time: new Date('1970-01-01T11:00:00.000Z'),
          end_time: new Date('1970-01-01T12:00:00.000Z'),
          day_of_week: 'monday',
          room: null,
          subjects: null,
          class_sections: null,
        },
      ]);
      const r = await service.upcomingClasses('u1');
      expect(r).toEqual([
        {
          id: 'e1',
          start_time: '09:00',
          end_time: '10:30',
          day_of_week: 'monday',
          room: 'R1',
          subject: { name: 'Math' },
          class: { name: 'Form 1A' },
        },
        {
          id: 'e2',
          start_time: '11:00',
          end_time: '12:00',
          day_of_week: 'monday',
          room: '',
          subject: { name: '' },
          class: { name: '' },
        },
      ]);
      // day filter is the lowercase tenant-tz weekday
      const call = mockPrisma.timetable_entries.findMany.mock.calls[0][0];
      expect(call.where.teacher_id).toBe('s1');
      expect(call.where.tenant_id).toBe('t1');
      expect(typeof call.where.day_of_week).toBe('string');
      expect(call.where.day_of_week).toBe(call.where.day_of_week.toLowerCase());
    });
  });
});
