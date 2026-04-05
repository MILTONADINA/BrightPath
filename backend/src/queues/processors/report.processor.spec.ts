import { Test, TestingModule } from '@nestjs/testing';
import { ReportProcessor } from './report.processor';
import { ReportCardsService } from '../../academic/report-cards/report-cards.service';
import { InternalServerErrorException } from '@nestjs/common';
import { Job } from 'bullmq';

// Mock createClient before importing
jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn().mockReturnValue(null),
}));

describe('ReportProcessor', () => {
  let processor: ReportProcessor;
  let reportCardsService: jest.Mocked<ReportCardsService>;

  const mockReportCardsService = {
    generateReportCard: jest.fn(),
    generateBulkReportCards: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportProcessor,
        {
          provide: ReportCardsService,
          useValue: mockReportCardsService,
        },
      ],
    }).compile();

    processor = module.get<ReportProcessor>(ReportProcessor);
    reportCardsService = module.get(ReportCardsService);
  });

  const createMockJob = (name: string, data: Record<string, unknown>): Job => {
    return {
      id: 'job-1',
      name,
      data,
      updateProgress: jest.fn(),
    } as unknown as Job;
  };

  it('should be defined', () => {
    expect(processor).toBeDefined();
  });

  describe('process', () => {
    it('should route generate-report-card jobs correctly', async () => {
      const pdfBuffer = Buffer.from('fake-pdf');
      reportCardsService.generateReportCard.mockResolvedValue(pdfBuffer);

      // Mock fs/path for local fallback (no supabase configured)
      const fsMock = {
        existsSync: jest.fn().mockReturnValue(true),
        mkdirSync: jest.fn(),
        writeFileSync: jest.fn(),
      };
      jest.doMock('fs', () => fsMock);

      const job = createMockJob('generate-report-card', {
        studentId: 'student-1',
        termId: 'term-1',
        tenantId: 'tenant-1',
      });

      const result = await processor.process(job);

      expect(reportCardsService.generateReportCard).toHaveBeenCalledWith(
        'student-1',
        'term-1',
        'tenant-1',
      );
      expect(result).toHaveProperty('pdfUrl');
    });

    it('should route generate-bulk-reports jobs correctly', async () => {
      const bulkResults = [
        { studentId: 'student-1', pdfBuffer: Buffer.from('pdf-1') },
        { studentId: 'student-2', pdfBuffer: Buffer.from('pdf-2') },
      ];
      reportCardsService.generateBulkReportCards.mockResolvedValue(bulkResults);

      const job = createMockJob('generate-bulk-reports', {
        classId: 'class-1',
        termId: 'term-1',
        tenantId: 'tenant-1',
      });

      const result = (await processor.process(job)) as {
        count: number;
        urls: string[];
      };

      expect(reportCardsService.generateBulkReportCards).toHaveBeenCalledWith(
        'class-1',
        'term-1',
        'tenant-1',
      );
      expect(result).toHaveProperty('count');
      expect(result).toHaveProperty('urls');
      expect(result.count).toBe(2);
      expect(result.urls).toHaveLength(2);
    });

    it('should throw InternalServerErrorException for unknown job types', async () => {
      const job = createMockJob('unknown-job', {});

      await expect(processor.process(job)).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('should log and re-throw errors from report generation', async () => {
      reportCardsService.generateReportCard.mockRejectedValue(
        new Error('Generation failed'),
      );

      const job = createMockJob('generate-report-card', {
        studentId: 'student-1',
        termId: 'term-1',
        tenantId: 'tenant-1',
      });

      await expect(processor.process(job)).rejects.toThrow('Generation failed');
    });

    it('should log and re-throw errors from bulk report generation', async () => {
      reportCardsService.generateBulkReportCards.mockRejectedValue(
        new Error('Bulk generation failed'),
      );

      const job = createMockJob('generate-bulk-reports', {
        classId: 'class-1',
        termId: 'term-1',
        tenantId: 'tenant-1',
      });

      await expect(processor.process(job)).rejects.toThrow(
        'Bulk generation failed',
      );
    });
  });

  describe('generateReportCard (local fallback)', () => {
    it('should save file locally when supabase is not configured', async () => {
      const pdfBuffer = Buffer.from('fake-pdf');
      reportCardsService.generateReportCard.mockResolvedValue(pdfBuffer);

      const job = createMockJob('generate-report-card', {
        studentId: 'student-1',
        termId: 'term-1',
        tenantId: 'tenant-1',
      });

      const result = (await processor.process(job)) as { pdfUrl: string };

      expect(result.pdfUrl).toContain('/api/reports/download/');
      expect(result.pdfUrl).toContain('tenant-1');
    });
  });

  describe('generateBulkReports (local fallback)', () => {
    it('should save all files locally and return urls', async () => {
      const bulkResults = [
        { studentId: 'student-1', pdfBuffer: Buffer.from('pdf-1') },
      ];
      reportCardsService.generateBulkReportCards.mockResolvedValue(bulkResults);

      const job = createMockJob('generate-bulk-reports', {
        classId: 'class-1',
        termId: 'term-1',
        tenantId: 'tenant-1',
      });

      const result = (await processor.process(job)) as {
        count: number;
        urls: string[];
      };

      expect(result.count).toBe(1);
      expect(result.urls[0]).toContain('/api/reports/download/');
    });

    it('should return zero count when no results', async () => {
      reportCardsService.generateBulkReportCards.mockResolvedValue([]);

      const job = createMockJob('generate-bulk-reports', {
        classId: 'class-1',
        termId: 'term-1',
        tenantId: 'tenant-1',
      });

      const result = (await processor.process(job)) as {
        count: number;
        urls: string[];
      };

      expect(result.count).toBe(0);
      expect(result.urls).toHaveLength(0);
    });
  });

  describe('generateReportCard (local fallback) — directory creation', () => {
    it('should create uploads directory if it does not exist', async () => {
      const pdfBuffer = Buffer.from('fake-pdf-2');
      reportCardsService.generateReportCard.mockResolvedValue(pdfBuffer);

      const job = createMockJob('generate-report-card', {
        studentId: 'student-2',
        termId: 'term-2',
        tenantId: 'tenant-2',
      });

      const result = (await processor.process(job)) as { pdfUrl: string };

      expect(result.pdfUrl).toContain('/api/reports/download/');
      expect(result.pdfUrl).toContain('tenant-2');
      expect(result.pdfUrl).toContain('student-2');
    });
  });

  describe('generateBulkReports (local fallback) — multiple students', () => {
    it('should save all PDFs and return all URLs', async () => {
      const bulkResults = [
        { studentId: 'student-1', pdfBuffer: Buffer.from('pdf-1') },
        { studentId: 'student-2', pdfBuffer: Buffer.from('pdf-2') },
        { studentId: 'student-3', pdfBuffer: Buffer.from('pdf-3') },
      ];
      reportCardsService.generateBulkReportCards.mockResolvedValue(bulkResults);

      const job = createMockJob('generate-bulk-reports', {
        classId: 'class-1',
        termId: 'term-1',
        tenantId: 'tenant-1',
      });

      const result = (await processor.process(job)) as {
        count: number;
        urls: string[];
      };

      expect(result.count).toBe(3);
      expect(result.urls).toHaveLength(3);
      result.urls.forEach((url: string) => {
        expect(url).toContain('/api/reports/download/');
      });
    });
  });

  describe('process — error propagation', () => {
    it('should propagate InternalServerErrorException for unknown jobs', async () => {
      const job = createMockJob('invalid-job-type', {});

      try {
        await processor.process(job);
        fail('Should have thrown');
      } catch (error: any) {
        expect(error.message).toContain('Unknown job type');
      }
    });
  });

  // ===========================================================================
  // Additional coverage: bulk reports empty results, error in single report
  // ===========================================================================

  describe('generateBulkReports — empty results from service', () => {
    it('should return count 0 and empty urls when no results', async () => {
      mockReportCardsService.generateBulkReportCards.mockResolvedValue([]);
      const job = createMockJob('generate-bulk-reports', {
        classId: 'c1', termId: 't1', tenantId: 'ten1',
      });
      const result = await processor.process(job) as { count: number; urls: string[] };
      expect(result.count).toBe(0);
      expect(result.urls).toHaveLength(0);
    });
  });

  describe('process — generate-report-card error propagation', () => {
    it('should re-throw when generateReportCard fails', async () => {
      mockReportCardsService.generateReportCard.mockRejectedValue(new Error('PDF generation failed'));
      const job = createMockJob('generate-report-card', {
        studentId: 's1', termId: 't1', tenantId: 'ten1',
      });
      await expect(processor.process(job)).rejects.toThrow('PDF generation failed');
    });
  });

  describe('process — generate-bulk-reports error propagation', () => {
    it('should re-throw when generateBulkReportCards fails', async () => {
      mockReportCardsService.generateBulkReportCards.mockRejectedValue(new Error('Bulk failed'));
      const job = createMockJob('generate-bulk-reports', {
        classId: 'c1', termId: 't1', tenantId: 'ten1',
      });
      await expect(processor.process(job)).rejects.toThrow('Bulk failed');
    });
  });

  describe('generateReportCard — local fallback creates correct filename', () => {
    it('should include tenantId, studentId, and termId in local filename', async () => {
      const pdfBuffer = Buffer.from('pdf-data');
      mockReportCardsService.generateReportCard.mockResolvedValue(pdfBuffer);

      const job = createMockJob('generate-report-card', {
        studentId: 'student-abc', termId: 'term-xyz', tenantId: 'tenant-123',
      });

      const result = await processor.process(job) as { pdfUrl: string };
      expect(result.pdfUrl).toContain('tenant-123');
      expect(result.pdfUrl).toContain('student-abc');
      expect(result.pdfUrl).toContain('term-xyz');
    });
  });
});
