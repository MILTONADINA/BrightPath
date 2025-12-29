import { Test, TestingModule } from '@nestjs/testing';
import { AlumniService } from './alumni.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AlumniService', () => {
  let service: AlumniService;

  const mockPrismaService = {
    alumni: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlumniService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<AlumniService>(AlumniService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('registerAlumni', () => {
    it('should register a student as alumni', async () => {
      const alumniDto = {
        studentId: 'student-123',
        graduationYear: 2024,
        currentEmployer: 'Tech Company',
        currentPosition: 'Software Engineer',
      };

      mockPrismaService.alumni.create.mockResolvedValue({
        id: '1',
        ...alumniDto,
      });

      const result = await service.registerAlumni(alumniDto);

      expect(result.graduationYear).toBe(2024);
    });
  });

  describe('getAlumni', () => {
    it('should return all alumni', async () => {
      const mockAlumni = [
        { id: '1', graduationYear: 2023 },
        { id: '2', graduationYear: 2024 },
      ];

      mockPrismaService.alumni.findMany.mockResolvedValue(mockAlumni);

      const result = await service.getAlumni('tenant-123');

      expect(result).toHaveLength(2);
    });

    it('should filter by graduation year', async () => {
      const mockAlumni = [{ id: '1', graduationYear: 2024 }];

      mockPrismaService.alumni.findMany.mockResolvedValue(mockAlumni);

      const result = await service.getAlumni('tenant-123', {
        graduationYear: 2024,
      });

      expect(result[0].graduationYear).toBe(2024);
    });
  });

  describe('updateAlumniProfile', () => {
    it('should update alumni information', async () => {
      mockPrismaService.alumni.update.mockResolvedValue({
        id: '1',
        currentEmployer: 'New Company',
        currentPosition: 'Senior Developer',
      });

      const result = await service.updateAlumniProfile('1', {
        currentEmployer: 'New Company',
        currentPosition: 'Senior Developer',
      });

      expect(result.currentEmployer).toBe('New Company');
    });
  });
});
