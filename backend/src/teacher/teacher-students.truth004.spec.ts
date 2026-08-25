import { PrismaService } from '../prisma/prisma.service';
import { TeacherClassesService } from './teacher-classes.service';
import { TeacherStudentsService } from './teacher-students.service';

describe('TeacherStudentsService INV-TRUTH-004 complete reads', () => {
  const tenantId = 'tenant-1';
  let prisma: any;
  let service: TeacherStudentsService;

  const cap = <T>(rows: T[], query: { take?: number }): T[] =>
    query.take === undefined ? rows : rows.slice(0, query.take);

  beforeEach(() => {
    prisma = {
      timetable_entries: {
        findMany: jest.fn(),
        groupBy: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      student_enrollments: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      assignment_submissions: { count: jest.fn().mockResolvedValue(0) },
      tenants: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    service = new TeacherStudentsService(
      prisma as PrismaService,
      {
        getStaffId: jest.fn().mockResolvedValue('staff-1'),
        getTeacherClasses: jest.fn().mockImplementation(() =>
          prisma.timetable_entries.findMany({
            where: { tenant_id: tenantId },
          }),
        ),
      } as any as TeacherClassesService,
    );
  });

  it('keeps a course after 100 timetable rows discarded by grouping', async () => {
    const entries = [
      ...Array.from({ length: 100 }, () => ({ subject_id: null })),
      {
        subject_id: 'subject-late',
        subjects: { id: 'subject-late', name: 'Late subject' },
        class_section_id: 'class-late',
        class_sections: { id: 'class-late', name: 'Late class' },
      },
    ];
    prisma.timetable_entries.findMany.mockImplementation((query: any) =>
      cap(entries, query),
    );

    const courses = await service.getTeacherCourses('teacher-1', tenantId);

    expect(courses.map((course) => course.course_id)).toContain('subject-late');
  });

  it('preserves every class while grouping timetable rows by course', async () => {
    const entries = ['class-1', 'class-1', 'class-2'].map((classId) => ({
      subject_id: 'subject-1',
      subjects: { id: 'subject-1', name: 'Subject' },
      class_section_id: classId,
      class_sections: { id: classId, name: classId },
    }));
    prisma.timetable_entries.findMany.mockImplementation((query: any) => {
      const rows = query.distinct ? entries.slice(0, 1) : entries;
      return cap(rows, query);
    });

    const courses = await service.getTeacherCourses('teacher-1', tenantId);

    expect(courses[0].classes.map((item) => item.id)).toEqual([
      'class-1',
      'class-2',
    ]);
  });

  it('keeps a class and subject beyond the former 100-row selector cap', async () => {
    const entries = [
      ...Array.from({ length: 100 }, () => ({
        class_section_id: null,
        class_sections: null,
        subject_id: null,
        subjects: null,
      })),
      {
        class_section_id: 'class-late',
        class_sections: { id: 'class-late', name: 'Late class' },
        subject_id: 'subject-late',
        subjects: { id: 'subject-late', name: 'Late subject' },
      },
    ];
    prisma.timetable_entries.findMany.mockImplementation((query: any) =>
      cap(entries, query),
    );

    const result = await service.getClassesAndSubjects('teacher-1', tenantId);

    expect(result.classes.map((item) => item.id)).toContain('class-late');
    expect(result.subjects.map((item) => item.id)).toContain('subject-late');
  });

  it('counts students across every grouped teacher class', async () => {
    const classes = Array.from({ length: 101 }, (_, index) => ({
      class_section_id: `class-${index}`,
      _count: 1,
    }));
    prisma.timetable_entries.groupBy.mockResolvedValue(classes);
    prisma.timetable_entries.findMany.mockImplementation((query: any) =>
      cap(classes, query),
    );
    prisma.student_enrollments.count.mockImplementation(
      ({ where }: any) => where.class_section_id.in.length,
    );

    const stats = await service.getTeacherStats('teacher-1', tenantId);

    expect(stats.classCount).toBe(101);
    expect(stats.studentCount).toBe(101);
  });

  it('keeps students reached through a class beyond the former 100-row cap', async () => {
    const classes = Array.from({ length: 101 }, (_, index) => ({
      class_section_id: index === 100 ? 'class-late' : `class-${index}`,
    }));
    prisma.timetable_entries.findMany.mockImplementation((query: any) =>
      cap(classes, query),
    );
    prisma.student_enrollments.findMany.mockImplementation((query: any) =>
      query.where.class_section_id.in.includes('class-late')
        ? [{ student_id: 'student-late' }]
        : [],
    );

    const students = await service.getTeacherStudents('teacher-1', tenantId);

    expect(students).toContainEqual({ student_id: 'student-late' });
  });

  it('returns the complete roster beyond the former 100-row output cap', async () => {
    prisma.timetable_entries.findMany.mockResolvedValue([
      { class_section_id: 'class-1' },
    ]);
    const enrollments = Array.from({ length: 101 }, (_, index) => ({
      student_id: `student-${index}`,
    }));
    prisma.student_enrollments.findMany.mockImplementation((query: any) =>
      cap(enrollments, query),
    );

    const students = await service.getTeacherStudents('teacher-1', tenantId);

    expect(students).toHaveLength(101);
  });
});
