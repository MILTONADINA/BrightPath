import { Test, TestingModule } from '@nestjs/testing';
import { ProgramsService } from './programs.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ProgramsService', () => {
  let service: ProgramsService;

  const mockPrismaService = {
    programs: {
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
    organizations: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProgramsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<ProgramsService>(ProgramsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      await expect(
        service.create('user-1', { program_name: 'BSc CS' } as any),
      ).rejects.toThrow();
    });

    it('should resolve organization_id from tenant if not provided', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      mockPrismaService.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
      mockPrismaService.programs.create.mockResolvedValue({ id: 'prog-1' });

      await service.create('user-1', { program_name: 'BSc CS' } as any);

      expect(mockPrismaService.organizations.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-1' } }),
      );
    });
  });
});
