import { PrismaService } from '../prisma/prisma.service';
import { TeacherClassesService } from './teacher-classes.service';
import { TeacherParentsService } from './teacher-parents.service';
import { staffedAt } from './teaching-assignee.spec-helper';

describe('TeacherParentsService INV-TRUTH-004 complete reads', () => {
  const tenantId = 'tenant-1';
  let prisma: any;
  let classesService: any;
  let service: TeacherParentsService;

  const cap = <T>(rows: T[], query: { take?: number }): T[] =>
    query.take === undefined ? rows : rows.slice(0, query.take);

  const link = (studentId: string, guardianId: string) => ({
    student_id: studentId,
    guardians: {
      id: guardianId,
      user_id: `user-${guardianId}`,
      first_name: 'Parent',
      last_name: guardianId,
      email: `${guardianId}@test.invalid`,
      phone_primary: '+254700000000',
    },
  });

  beforeEach(() => {
    prisma = staffedAt(
      {
        student_enrollments: { findMany: jest.fn() },
        student_guardians: { findMany: jest.fn() },
        class_sections: {
          findFirst: jest.fn().mockImplementation(({ where }: any) => ({
            id: where.id,
            class_id: null,
            classes: { organization_id: 'school-a' },
            programs: null,
          })),
          findMany: jest.fn().mockResolvedValue([]),
        },
        classes: { findFirst: jest.fn().mockResolvedValue(null) },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ role: 'admin', organization_id: null }]),
        },
        class_subjects: { findMany: jest.fn().mockResolvedValue([]) },
        timetable_entries: { findMany: jest.fn().mockResolvedValue([]) },
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
        },
        staff: { findFirst: jest.fn().mockResolvedValue(null) },
      },
      'school-a',
    );
    classesService = {
      getMyClasses: jest.fn(),
      getParentAudienceClassIds: jest
        .fn()
        .mockImplementation(async () =>
          (await classesService.getMyClasses()).map(
            ({ class_id }: { class_id: string }) => class_id,
          ),
        ),
    };
    service = new TeacherParentsService(
      prisma as PrismaService,
      classesService as TeacherClassesService,
    );
  });

  it('keeps a class guardian whose student is beyond the former 100-row cap', async () => {
    const enrollments = Array.from({ length: 101 }, (_, index) => ({
      student_id: index === 100 ? 'student-late' : `student-${index}`,
    }));
    prisma.student_enrollments.findMany.mockImplementation((query: any) =>
      cap(enrollments, query),
    );
    prisma.student_guardians.findMany.mockImplementation((query: any) =>
      query.where.student_id.in.includes('student-late')
        ? [link('student-late', 'guardian-late')]
        : [],
    );

    const parents = await service.getClassParents(
      'class-1',
      'admin-1',
      tenantId,
      ['admin'],
    );

    expect(parents.map((parent) => parent.id)).toContain('guardian-late');
  });

  it('keeps a teacher guardian whose student is beyond the former 1000-row cap', async () => {
    classesService.getMyClasses.mockResolvedValue([{ class_id: 'class-1' }]);
    const enrollments = Array.from({ length: 1001 }, (_, index) => ({
      student_id: index === 1000 ? 'student-late' : `student-${index}`,
    }));
    prisma.student_enrollments.findMany.mockImplementation((query: any) =>
      cap(enrollments, query),
    );
    prisma.student_guardians.findMany.mockImplementation((query: any) =>
      query.where.student_id.in.includes('student-late')
        ? [link('student-late', 'guardian-late')]
        : [],
    );

    const parents = await service.getAllParents('teacher-1', tenantId);

    expect(parents.map((parent) => parent.id)).toContain('guardian-late');
  });

  it('de-duplicates the complete guardian-link set beyond 1000 rows', async () => {
    classesService.getMyClasses.mockResolvedValue([{ class_id: 'class-1' }]);
    prisma.student_enrollments.findMany.mockResolvedValue([
      { student_id: 'student-1' },
    ]);
    const links = [
      ...Array.from({ length: 1000 }, () => link('student-1', 'guardian-1')),
      link('student-1', 'guardian-late'),
    ];
    prisma.student_guardians.findMany.mockImplementation((query: any) =>
      cap(links, query),
    );

    const parents = await service.getAllParents('teacher-1', tenantId);

    expect(parents.map((parent) => parent.id)).toEqual([
      'guardian-1',
      'guardian-late',
    ]);
  });

  it('authorizes a teacher class beyond the former 100-pair scope cap', async () => {
    const timetableRows = Array.from({ length: 101 }, (_, index) => ({
      class_section_id: index === 100 ? 'class-late' : `class-${index}`,
      subject_id: `subject-${index}`,
      class_sections: {
        id: index === 100 ? 'class-late' : `class-${index}`,
        name: `Class ${index}`,
        classes: { organization_id: 'school-a' },
        grade_levels: null,
        _count: { student_enrollments: 1 },
      },
      subjects: { id: `subject-${index}`, name: `Subject ${index}` },
    }));
    prisma.staff = {
      findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }),
    };
    staffedAt(prisma, 'school-a');
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: null },
    ]);
    prisma.class_subjects.findMany.mockResolvedValue([]);
    prisma.timetable_entries = {
      findMany: jest
        .fn()
        .mockImplementation((query: any) => cap(timetableRows, query)),
    };
    prisma.class_sections.findMany.mockResolvedValue([]);
    prisma.student_enrollments.findMany.mockResolvedValue([
      { student_id: 'student-late' },
    ]);
    prisma.student_guardians.findMany.mockResolvedValue([
      link('student-late', 'guardian-late'),
    ]);
    const completeClasses = new TeacherClassesService(prisma as PrismaService);
    const integratedService = new TeacherParentsService(
      prisma as PrismaService,
      completeClasses,
    );

    const parents = await integratedService.getClassParents(
      'class-late',
      'teacher-1',
      tenantId,
      ['teacher'],
    );

    expect(parents.map((parent) => parent.id)).toContain('guardian-late');
  });
});
