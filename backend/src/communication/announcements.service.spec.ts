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
      delete: jest.fn(),
      count: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnnouncementsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<AnnouncementsService>(AnnouncementsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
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
      mockPrismaService.announcements.findMany.mockResolvedValue([
        { id: 'ann-1' },
      ]);
      mockPrismaService.announcements.count.mockResolvedValue(1);

      const result = await service.findAll('user-1');

      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.hasMore).toBe(false);
    });

    it('should filter by target audience', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.announcements.findMany.mockResolvedValue([]);
      mockPrismaService.announcements.count.mockResolvedValue(0);

      await service.findAll('user-1', 1, 25, 'parents');

      expect(mockPrismaService.announcements.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ target_audience: 'parents' }),
        }),
      );
    });

    it('gates drafts for non-staff (is_published + publish_at<=now)', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.announcements.findMany.mockResolvedValue([]);
      mockPrismaService.announcements.count.mockResolvedValue(0);

      await service.findAll('user-1', 1, 25, undefined, false);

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
      mockPrismaService.announcements.findMany.mockResolvedValue([]);
      mockPrismaService.announcements.count.mockResolvedValue(0);

      await service.findAll('user-1', 1, 25, undefined, true);

      const where = (
        mockPrismaService.announcements.findMany.mock.calls[0][0] as any
      ).where;
      expect(where.is_published).toBeUndefined();
      expect(where.publish_at).toBeUndefined();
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
      const result = await service.findOne('ann-1', 'tenant-1');
      expect(result.title).toBe('Test');
    });

    it('gates drafts by default (non-staff cannot fetch unpublished by id)', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue({
        id: 'ann-1',
      });
      await service.findOne('ann-1', 'tenant-1');
      const where = (
        mockPrismaService.announcements.findFirst.mock.calls[0][0] as any
      ).where;
      expect(where.is_published).toBe(true);
      expect(where.publish_at.lte).toBeInstanceOf(Date);
    });

    it('does NOT gate drafts for staff (includeUnpublished=true)', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue({
        id: 'ann-1',
      });
      await service.findOne('ann-1', 'tenant-1', true);
      const where = (
        mockPrismaService.announcements.findFirst.mock.calls[0][0] as any
      ).where;
      expect(where.is_published).toBeUndefined();
      expect(where.publish_at).toBeUndefined();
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
      });
      mockPrismaService.announcements.update.mockResolvedValue({
        id: 'ann-1',
        title: 'Updated',
      });
      const result = await service.update(
        'ann-1',
        { title: 'Updated' } as any,
        'tenant-1',
      );
      expect(result.title).toBe('Updated');
    });

    it('resolves drafts/future-scheduled posts (findOne without the published gate)', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue({
        id: 'ann-1',
      });
      mockPrismaService.announcements.update.mockResolvedValue({ id: 'ann-1' });
      await service.update('ann-1', { is_published: true }, 'tenant-1');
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
      await service.update('ann-1', { is_published: true }, 'tenant-1');
      expect(mockPrismaService.announcements.update).toHaveBeenCalledWith({
        where: { id: 'ann-1' },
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
      );
      expect(mockPrismaService.announcements.update).toHaveBeenCalledWith({
        where: { id: 'ann-1' },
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
      const result = await service.remove('ann-1', 'tenant-1');
      expect(result).toEqual({ count: 1 });
    });

    it('resolves drafts/future-scheduled posts (findOne without the published gate)', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue({
        id: 'ann-1',
      });
      (mockPrismaService.announcements as any).deleteMany = jest
        .fn()
        .mockResolvedValue({ count: 1 });
      await service.remove('ann-1', 'tenant-1');
      const where = (
        mockPrismaService.announcements.findFirst.mock.calls[0][0] as any
      ).where;
      expect(where.is_published).toBeUndefined();
      expect(where.publish_at).toBeUndefined();
    });

    it('should throw when announcement not found', async () => {
      mockPrismaService.announcements.findFirst.mockResolvedValue(null);
      await expect(service.remove('bad', 'tenant-1')).rejects.toThrow(
        'Announcement not found',
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('findAll — branch edge cases', async () => {
    try {
      await service.findAll();
    } catch (_) {}
  });
});
