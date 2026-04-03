import { Test, TestingModule } from '@nestjs/testing';
import { TermsService } from './terms.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TermsService', () => {
  let service: TermsService;

  const mockPrismaService = {
    terms: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    academic_years: {
      findFirst: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TermsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<TermsService>(TermsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should throw if academic year not found', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        service.create({
          academic_year_id: 'ay-1',
          tenant_id: 'tenant-1',
          term_name: 'Term 1',
        } as any),
      ).rejects.toThrow('Academic year not found');
    });

    it('should throw if start date is after end date', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });

      await expect(
        service.create({
          academic_year_id: 'ay-1',
          tenant_id: 'tenant-1',
          term_name: 'Term 1',
          start_date: '2025-06-01',
          end_date: '2025-03-01',
        } as any),
      ).rejects.toThrow('Term start date must be before end date');
    });
  });
});
