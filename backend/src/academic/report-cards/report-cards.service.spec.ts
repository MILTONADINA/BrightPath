import { Test, TestingModule } from '@nestjs/testing';
import { ReportCardsService } from './report-cards.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('ReportCardsService', () => {
  let service: ReportCardsService;

  const mockPrismaService = {
    students: {
      findFirst: jest.fn(),
    },
    terms: {
      findFirst: jest.fn(),
    },
    grades: {
      findMany: jest.fn(),
    },
    attendance: {
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportCardsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<ReportCardsService>(ReportCardsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generateReportCard', () => {
    it('should throw NotFoundException if student not found', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.generateReportCard('student-1', 'term-1', 'tenant-1'),
      ).rejects.toThrow();
    });
  });
});
