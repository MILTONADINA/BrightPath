import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AnnouncementsService } from './announcements.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AnnouncementsService', () => {
  let service: AnnouncementsService;

  const mockPrismaService = {
    announcements: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    organizations: { findMany: jest.fn() },
    classes: { findFirst: jest.fn() },
    // Backing the server-derived audience predicate (announcement-audience.guard).
    user_roles: { findMany: jest.fn() },
    students: { findMany: jest.fn() },
    student_guardians: { findMany: jest.fn() },
    student_enrollments: { findMany: jest.fn() },
  };
  const adminRows = [{ role: 'admin', organization_id: 'org-1' }];
  const studentRows = [{ role: 'student', organization_id: 'org-1' }];
  const parentRows = [{ role: 'parent', organization_id: 'org-1' }];

  /** Default the audience-guard reads so each test only sets what it cares about. */
  const audienceMocks = (roles: string[] = []) => {
    mockPrismaService.user_roles.findMany.mockResolvedValue(
      roles.map((role) => ({ role })),
    );
    mockPrismaService.students.findMany.mockResolvedValue([]);
    mockPrismaService.student_guardians.findMany.mockResolvedValue([]);
    mockPrismaService.student_enrollments.findMany.mockResolvedValue([]);
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnnouncementsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<AnnouncementsService>(AnnouncementsService);
    mockPrismaService.announcements.updateMany.mockResolvedValue({ count: 1 });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create an announcement scoped to user tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.announcements.create.mockResolvedValue({ id: 'ann-1' });

      const result = await service.create(
        { title: 'Test', content: 'Content' } as any,
        'user-1',
        adminRows,
      );

      expect(mockPrismaService.announcements.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 'tenant-1',
            author_id: 'user-1',
          }),
        }),
      );
      expect(result.id).toBe('ann-1');
    });

    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(
        service.create({ title: 'Test' } as any, 'user-1'),
      ).rejects.toThrow();
    });
  });

  describe('findAll', () => {
    it('should return paginated announcements', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      audienceMocks(['student']);
      mockPrismaService.announcements.findMany.mockResolvedValue([
        { id: 'ann-1' },
      ]);
      mockPrismaService.announcements.count.mockResolvedValue(1);

      const result = await service.findAll(
        'user-1',
        1,
        25,
        undefined,
        false,
        studentRows,
      );

      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.hasMore).toBe(false);
    });

    // CONTRACT CHANGE (audience-leak fix): a client-supplied target_audience is
    // no longer written straight into the WHERE as a bare string. It is now
    // INTERSECTED with the server-derived set, so the predicate is
    // `target_audience: { in: [...] }`. The previous assertion
    // (`target_audience: 'parents'`) encoded the buggy contract in which the
    // query string alone decided the audience.
    it('narrows to the requested audience for an entitled caller', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      audienceMocks(['parent']);
      mockPrismaService.announcements.findMany.mockResolvedValue([]);
      mockPrismaService.announcements.count.mockResolvedValue(0);

      await service.findAll('user-1', 1, 25, 'parents', false, parentRows);

      expect(mockPrismaService.announcements.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            target_audience: { in: ['parents'] },
          }),
        }),
      );
    });

    it('REGRESSION: a student never receives staff-targeted announcements', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      audienceMocks(['student']);
      mockPrismaService.announcements.findMany.mockResolvedValue([]);
      mockPrismaService.announcements.count.mockResolvedValue(0);

      await service.findAll('user-1', 1, 25, undefined, false, studentRows);

      const where = (
        mockPrismaService.announcements.findMany.mock.calls[0][0] as any
      ).where;
      expect(where.target_audience.in).toEqual(['all', 'class', 'students']);
      expect(where.target_audience.in).not.toContain('staff');
      expect(where.target_audience.in).not.toContain('teachers');
      // count() must use the SAME predicate or the pager over-reports.
      const countWhere = (
        mockPrismaService.announcements.count.mock.calls[0][0] as any
      ).where;
      expect(countWhere.target_audience.in).toEqual([
        'all',
        'class',
        'students',
      ]);
    });

    it('REGRESSION: a student cannot widen the audience via the query param', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      audienceMocks(['student']);
      mockPrismaService.announcements.findMany.mockResolvedValue([]);
      mockPrismaService.announcements.count.mockResolvedValue(0);

      await service.findAll('user-1', 1, 25, 'staff', false, studentRows);

      const where = (
        mockPrismaService.announcements.findMany.mock.calls[0][0] as any
      ).where;
      expect(where.target_audience).toEqual({ in: [] });
    });

    it('REGRESSION: expired and other-class announcements are excluded for non-staff', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      audienceMocks(['student']);
      mockPrismaService.students.findMany.mockResolvedValue([{ id: 'stu-1' }]);
      mockPrismaService.student_enrollments.findMany.mockResolvedValue([
        { grade_level_id: 'grade-1', class_sections: { class_id: 'class-1' } },
      ]);
      mockPrismaService.announcements.findMany.mockResolvedValue([]);
      mockPrismaService.announcements.count.mockResolvedValue(0);

      await service.findAll('user-1', 1, 25, undefined, false, studentRows);

      const where = (
        mockPrismaService.announcements.findMany.mock.calls[0][0] as any
      ).where;
      expect(where.AND[0].OR[0]).toEqual({ expires_at: null });
      expect(where.AND[0].OR[1].expires_at.gt).toBeInstanceOf(Date);
      expect(where.AND[1].OR).toEqual([
        { target_class_id: null, target_grade_id: null },
        { target_class_id: { in: ['class-1'] } },
        { target_grade_id: { in: ['grade-1'] } },
      ]);
    });

    it('staff keep unrestricted audience access (no audience/expiry predicate)', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      audienceMocks(['admin']);
      mockPrismaService.announcements.findMany.mockResolvedValue([]);
      mockPrismaService.announcements.count.mockResolvedValue(0);

      await service.findAll('user-1', 1, 25, undefined, true, adminRows);

      const where = (
        mockPrismaService.announcements.findMany.mock.calls[0][0] as any
      ).where;
      expect(where.target_audience).toBeUndefined();
      expect(where.AND).toBeUndefined();
      expect(where.organization_id).toBe('org-1');
    });

    it('gates drafts for non-staff (is_published + publish_at<=now)', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      audienceMocks(['student']);
      mockPrismaService.announcements.findMany.mockResolvedValue([]);
      mockPrismaService.announcements.count.mockResolvedValue(0);

      await service.findAll('user-1', 1, 25, undefined, false, studentRows);

      const where = (
        mockPrismaService.announcements.findMany.mock.calls[0][0] as any
      ).where;
      expect(where.is_published).toBe(true);
      expect(where.publish_at.lte).toBeInstanceOf(Date);
    });

    it('does NOT gate drafts for staff (includeUnpublished=true)', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      audienceMocks(['admin']);
      mockPrismaService.announcements.findMany.mockResolvedValue([]);
      mockPrismaService.announcements.count.mockResolvedValue(0);

      await service.findAll('user-1', 1, 25, undefined, true, adminRows);

      const where = (
        mockPrismaService.announcements.findMany.mock.calls[0][0] as any
      ).where;
      expect(where.is_published).toBeUndefined();
      expect(where.publish_at).toBeUndefined();
    });

    it('pairs staff capability with its own organization row', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      audienceMocks();
      mockPrismaService.announcements.findMany.mockResolvedValue([]);
      mockPrismaService.announcements.count.mockResolvedValue(0);

      await service.findAll('user-1', 1, 25, undefined, true, [
        { role: 'admin', organization_id: 'school-A' },
        { role: 'student', organization_id: 'school-B' },
      ]);

      const branches = (
        mockPrismaService.announcements.findMany.mock.calls[0][0] as any
      ).where.OR;
      expect(branches[0]).toEqual({ organization_id: 'school-A' });
      expect(branches[1]).toEqual(
        expect.objectContaining({
          organization_id: 'school-B',
          is_published: true,
          target_audience: { in: ['all', 'class', 'students'] },
        }),
      );
    });

    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);
      await expect(service.findAll('user-1')).rejects.toThrow();
    });
  });

  describe('findOne', () => {
    it('should return announcement by id', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue({
        id: 'ann-1',
        title: 'Test',
      });
      const result = await service.findOne(
        'ann-1',
        'tenant-1',
        false,
        'user-1',
        studentRows,
      );
      expect(result.title).toBe('Test');
    });

    it('gates drafts by default (non-staff cannot fetch unpublished by id)', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue({
        id: 'ann-1',
        title: 'Updated',
      });
      await service.findOne('ann-1', 'tenant-1', false, 'user-1', studentRows);
      const where = (
        mockPrismaService.announcements.findFirst.mock.calls[0][0] as any
      ).where;
      expect(where.is_published).toBe(true);
      expect(where.publish_at.lte).toBeInstanceOf(Date);
    });

    it('REGRESSION: non-staff fetch-by-id excludes staff-only and expired posts', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue({
        id: 'ann-1',
      });
      await service.findOne('ann-1', 'tenant-1', false, 'user-1', studentRows);
      const where = (
        mockPrismaService.announcements.findFirst.mock.calls[0][0] as any
      ).where;
      expect(where.target_audience.in).toEqual(['all', 'class', 'students']);
      expect(where.target_audience.in).not.toContain('staff');
      expect(where.target_audience.in).not.toContain('teachers');
      expect(where.AND[0].OR[0]).toEqual({ expires_at: null });
      expect(where.AND[0].OR[1].expires_at.gt).toBeInstanceOf(Date);
    });

    it('does NOT gate drafts or audience for staff (includeUnpublished=true)', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue({
        id: 'ann-1',
      });
      audienceMocks(['admin']);
      await service.findOne('ann-1', 'tenant-1', true, 'admin-1', adminRows);
      const where = (
        mockPrismaService.announcements.findFirst.mock.calls[0][0] as any
      ).where;
      expect(where.is_published).toBeUndefined();
      expect(where.publish_at).toBeUndefined();
      expect(where.target_audience).toBeUndefined();
      expect(where.AND).toBeUndefined();
    });

    it('should throw when not found', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue(null);
      await expect(service.findOne('bad', 'tenant-1')).rejects.toThrow(
        'Announcement not found',
      );
    });
  });

  describe('update', () => {
    it('should update an announcement', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue({
        id: 'ann-1',
        title: 'Updated',
      });
      mockPrismaService.announcements.update.mockResolvedValue({
        id: 'ann-1',
        title: 'Updated',
      });
      const result = await service.update(
        'ann-1',
        { title: 'Updated' } as any,
        'tenant-1',
        adminRows,
      );
      expect(result.title).toBe('Updated');
    });

    it('resolves drafts/future-scheduled posts (findOne without the published gate)', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue({
        id: 'ann-1',
      });
      mockPrismaService.announcements.update.mockResolvedValue({ id: 'ann-1' });
      await service.update(
        'ann-1',
        { is_published: true },
        'tenant-1',
        adminRows,
      );
      const where = (
        mockPrismaService.announcements.findFirst.mock.calls[0][0] as any
      ).where;
      // Staff edit path must NOT apply the is_published/publish_at gate, so a
      // just-created draft can be published instead of 404ing.
      expect(where.is_published).toBeUndefined();
      expect(where.publish_at).toBeUndefined();
    });

    it('maps is_published (publish/unpublish) onto the real column', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue({
        id: 'ann-1',
      });
      mockPrismaService.announcements.update.mockResolvedValue({
        id: 'ann-1',
        is_published: true,
      });
      await service.update(
        'ann-1',
        { is_published: true },
        'tenant-1',
        adminRows,
      );
      expect(mockPrismaService.announcements.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'ann-1',
          tenant_id: 'tenant-1',
          organization_id: { in: ['org-1'] },
        },
        data: { is_published: true },
      });
    });

    it('drops phantom fields via the explicit allowlist (never spreads raw data)', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue({
        id: 'ann-1',
      });
      mockPrismaService.announcements.update.mockResolvedValue({ id: 'ann-1' });
      await service.update(
        'ann-1',
        {
          content: 'Body',
          target_audience: 'parents',
          // phantom fields that have no column — must be stripped, not 500
          is_active: true,
          is_pinned: true,
        } as any,
        'tenant-1',
        adminRows,
      );
      expect(mockPrismaService.announcements.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'ann-1',
          tenant_id: 'tenant-1',
          organization_id: { in: ['org-1'] },
        },
        data: { content: 'Body', target_audience: 'parents' },
      });
    });
  });

  describe('remove', () => {
    it('should delete an announcement', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue({
        id: 'ann-1',
      });
      (mockPrismaService.announcements as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });
      const result = await service.remove('ann-1', 'tenant-1', adminRows);
      expect(result).toEqual({ count: 1 });
    });

    it('resolves drafts/future-scheduled posts (findOne without the published gate)', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue({
        id: 'ann-1',
      });
      (mockPrismaService.announcements as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });
      await service.remove('ann-1', 'tenant-1', adminRows);
      const where = (
        mockPrismaService.announcements.deleteMany.mock.calls[0][0] as any
      ).where;
      expect(where).toEqual({
        id: 'ann-1',
        tenant_id: 'tenant-1',
        organization_id: { in: ['org-1'] },
      });
    });

    it('should throw when announcement not found', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue(null);
      mockPrismaService.announcements.deleteMany.mockResolvedValue({
        count: 0,
      });
      await expect(
        service.remove('bad', 'tenant-1', adminRows),
      ).rejects.toThrow('Announcement not found');
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('findAll without a caller whose profile has a tenant is refused before any announcement query', async () => {
    const error = await Promise.resolve()
      .then(() => service.findAll())
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error).toMatchObject({
      message: 'User not found or no tenant assigned',
    });
    expect(mockPrismaService.announcements.findMany).not.toHaveBeenCalled();
  });
});
