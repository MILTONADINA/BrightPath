import { Test, TestingModule } from '@nestjs/testing';
import { TeacherLmsDashboardService } from './teacher-lms-dashboard.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TeacherLmsDashboardService', () => {
  let service: TeacherLmsDashboardService;

  const mockPrisma = {
    $queryRaw: jest.fn(),
    profiles: { findUnique: jest.fn() },
    lms_assignments: { count: jest.fn(), findMany: jest.fn() },
    assignment_submissions: { count: jest.fn() },
    course_materials: { count: jest.fn(), findMany: jest.fn() },
  };

  const withTenant = (t: string | null) =>
    mockPrisma.profiles.findUnique.mockResolvedValue(
      t === null ? null : { tenant_id: t },
    );

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TeacherLmsDashboardService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(TeacherLmsDashboardService);
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  describe('dashboardStats', () => {
    it('returns zeroed counters and skips queries when no tenant', async () => {
      withTenant(null);
      const r = await service.dashboardStats('u1');
      expect(r).toEqual({
        assignments: 0,
        pending_submissions: 0,
        forum_posts: 0,
        materials: 0,
      });
      expect(mockPrisma.lms_assignments.count).not.toHaveBeenCalled();
    });

    it('tenant-scopes each counter and reports measured discussion forums', async () => {
      withTenant('t1');
      mockPrisma.lms_assignments.count.mockResolvedValue(4);
      mockPrisma.assignment_submissions.count.mockResolvedValue(2);
      mockPrisma.course_materials.count.mockResolvedValue(7);
      mockPrisma.$queryRaw.mockResolvedValue([{ count: 6n }]);
      const r = await service.dashboardStats('u1');
      expect(r).toEqual({
        assignments: 4,
        pending_submissions: 2,
        forum_posts: 6,
        materials: 7,
      });
      expect(mockPrisma.lms_assignments.count).toHaveBeenCalledWith({
        where: { created_by: 'u1', tenant_id: 't1' },
      });
      expect(mockPrisma.assignment_submissions.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          lms_assignments: { created_by: 'u1', tenant_id: 't1' },
          status: { in: ['submitted', 'late'] },
        },
      });
      expect(mockPrisma.course_materials.count).toHaveBeenCalledWith({
        where: { uploaded_by: 'u1', tenant_id: 't1' },
      });
    });
  });

  describe('recentAssignments', () => {
    it('returns [] with no tenant', async () => {
      withTenant(null);
      expect(await service.recentAssignments('u1')).toEqual([]);
      expect(mockPrisma.lms_assignments.findMany).not.toHaveBeenCalled();
    });

    it('maps due_date to ISO and pulls the submission count', async () => {
      withTenant('t1');
      const due = new Date('2026-02-01T09:00:00.000Z');
      mockPrisma.lms_assignments.findMany.mockResolvedValue([
        {
          id: 'a1',
          title: 'Essay',
          due_date: due,
          _count: { assignment_submissions: 5 },
        },
        {
          id: 'a2',
          title: 'Quiz',
          due_date: null,
          _count: { assignment_submissions: 0 },
        },
      ]);
      const r = await service.recentAssignments('u1', 3);
      expect(r).toEqual([
        {
          id: 'a1',
          title: 'Essay',
          due_date: due.toISOString(),
          submission_count: 5,
        },
        { id: 'a2', title: 'Quiz', due_date: undefined, submission_count: 0 },
      ]);
      expect(mockPrisma.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { created_by: 'u1', tenant_id: 't1' },
          take: 3,
        }),
      );
    });

    it('clamps a bad limit to the default of 5', async () => {
      withTenant('t1');
      mockPrisma.lms_assignments.findMany.mockResolvedValue([]);
      await service.recentAssignments('u1', 0);
      expect(mockPrisma.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 5 }),
      );
    });

    it('clamps an oversized limit to 100', async () => {
      withTenant('t1');
      mockPrisma.lms_assignments.findMany.mockResolvedValue([]);
      await service.recentAssignments('u1', 9999);
      expect(mockPrisma.lms_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 100 }),
      );
    });
  });

  describe('materialsWithCourses', () => {
    it('returns [] with no tenant', async () => {
      withTenant(null);
      expect(await service.materialsWithCourses('u1')).toEqual([]);
      expect(mockPrisma.course_materials.findMany).not.toHaveBeenCalled();
    });

    it('INV-STORAGE-006: reports a stored file without returning its key', async () => {
      withTenant('t1');
      mockPrisma.course_materials.findMany.mockResolvedValue([
        {
          id: 'm3',
          title: 'Slides',
          description: null,
          file_url: 't1/document/2026/0f0e.pdf',
          external_url: null,
          material_type: 'document',
          created_at: null,
          course_id: null,
          subjects: null,
          courses: null,
        },
      ]);
      const [row] = await service.materialsWithCourses('u1');
      expect(row).toMatchObject({
        file_url: null,
        has_file: true,
        external_url: null,
      });
      expect(JSON.stringify(row)).not.toContain('t1/document/2026/0f0e.pdf');
    });

    it('maps material_type->file_type and joins course/subject names', async () => {
      withTenant('t1');
      const created = new Date('2026-01-15T00:00:00.000Z');
      mockPrisma.course_materials.findMany.mockResolvedValue([
        {
          id: 'm1',
          title: 'Notes',
          description: 'Chapter 1',
          file_url: 'https://f/1',
          material_type: 'document',
          created_at: created,
          course_id: 'c1',
          subjects: { name: 'Math' },
          courses: { course_name: 'Algebra' },
        },
        {
          id: 'm2',
          title: 'Video',
          description: null,
          file_url: null,
          material_type: 'video',
          created_at: null,
          course_id: null,
          subjects: null,
          courses: null,
        },
      ]);
      const r = await service.materialsWithCourses('u1');
      // INV-STORAGE-006: a foreign URL stored in file_url is a hyperlink,
      // never uploaded evidence; no stored key is ever returned.
      expect(r[0]).toEqual({
        id: 'm1',
        title: 'Notes',
        description: 'Chapter 1',
        file_url: null,
        has_file: false,
        external_url: 'https://f/1',
        file_type: 'document',
        created_at: created.toISOString(),
        subjects: { name: 'Math' },
        course_id: 'c1',
        course_name: 'Algebra',
      });
      expect(r[1]).toEqual({
        id: 'm2',
        title: 'Video',
        description: undefined,
        file_url: null,
        has_file: false,
        external_url: undefined,
        file_type: 'video',
        created_at: undefined,
        subjects: undefined,
        course_id: undefined,
        course_name: undefined,
      });
      expect(mockPrisma.course_materials.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { uploaded_by: 'u1', tenant_id: 't1' },
          orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
          skip: 0,
          take: 100,
        }),
      );
    });
  });
});
