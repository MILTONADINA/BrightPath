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
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      mockPrismaService.announcements.create.mockResolvedValue({ id: 'ann-1' });

      const result = await service.create(
        { title: 'Test', content: 'Content' } as any,
        'user-1',
      );

      expect(mockPrismaService.announcements.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenant_id: 'tenant-1', author_id: 'user-1' }),
        }),
      );
      expect(result.id).toBe('ann-1');
    });

    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      await expect(
        service.create({ title: 'Test' } as any, 'user-1'),
      ).rejects.toThrow();
    });
  });
});
