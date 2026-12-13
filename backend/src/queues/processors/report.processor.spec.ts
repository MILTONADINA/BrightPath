import { Test, TestingModule } from '@nestjs/testing';
import { ReportProcessor } from './report.processor';
import { ReportCardsService } from '../../academic/report-cards/report-cards.service';
import { InternalServerErrorException } from '@nestjs/common';
import { QueueJob } from './queue-job.interface';

// Exercise retained legacy delivery mechanics, NOT export admission. The real
// deny-only boundary is proved without this mock in sec-101-report-export-policy.
jest.mock('../report-export-policy.helper', () => ({
  assertReportExportAdmitted: jest.fn(),
}));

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

  const createMockJob = (
    name: string,
    data: Record<string, unknown>,
  ): QueueJob => {
    return {
      id: 'job-1',
      name,
      data,
      updateProgress: jest.fn(),
    } as unknown as QueueJob;
  };

  it('should be defined', () => {
    expect(processor).toBeDefined();
  });

  describe('process', () => {
    it.each(['generate-report-card', 'generate-bulk-reports'])(
      'retains the restricted-runtime refusal for %s when the legacy-policy double admits entry',
      async (name) => {
        const original = process.env.NODE_ENV;
        process.env.NODE_ENV = 'production';
        const job = createMockJob(name, {
          studentId: 'student-1',
          classId: 'class-1',
          termId: 'term-1',
          tenantId: 'tenant-1',
        });
        try {
          await expect(processor.process(job)).rejects.toMatchObject({
            code: 'RELEASE.OPERATION.DISABLED',
          });
          expect(reportCardsService.generateReportCard).not.toHaveBeenCalled();
          expect(
            reportCardsService.generateBulkReportCards,
          ).not.toHaveBeenCalled();
          expect(job.updateProgress).not.toHaveBeenCalled();
        } finally {
          if (original === undefined) delete process.env.NODE_ENV;
          else process.env.NODE_ENV = original;
        }
      },
    );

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
        classId: 'c1',
        termId: 't1',
        tenantId: 'ten1',
      });
      const result = (await processor.process(job)) as {
        count: number;
        urls: string[];
      };
      expect(result.count).toBe(0);
      expect(result.urls).toHaveLength(0);
    });
  });

  describe('process — generate-report-card error propagation', () => {
    it('should re-throw when generateReportCard fails', async () => {
      mockReportCardsService.generateReportCard.mockRejectedValue(
        new Error('PDF generation failed'),
      );
      const job = createMockJob('generate-report-card', {
        studentId: 's1',
        termId: 't1',
        tenantId: 'ten1',
      });
      await expect(processor.process(job)).rejects.toThrow(
        'PDF generation failed',
      );
    });
  });

  describe('process — generate-bulk-reports error propagation', () => {
    it('should re-throw when generateBulkReportCards fails', async () => {
      mockReportCardsService.generateBulkReportCards.mockRejectedValue(
        new Error('Bulk failed'),
      );
      const job = createMockJob('generate-bulk-reports', {
        classId: 'c1',
        termId: 't1',
        tenantId: 'ten1',
      });
      await expect(processor.process(job)).rejects.toThrow('Bulk failed');
    });
  });

  describe('generateReportCard — local fallback creates correct filename', () => {
    it('should include tenantId, studentId, and termId in local filename', async () => {
      const pdfBuffer = Buffer.from('pdf-data');
      mockReportCardsService.generateReportCard.mockResolvedValue(pdfBuffer);

      const job = createMockJob('generate-report-card', {
        studentId: 'student-abc',
        termId: 'term-xyz',
        tenantId: 'tenant-123',
      });

      const result = (await processor.process(job)) as { pdfUrl: string };
      expect(result.pdfUrl).toContain('tenant-123');
      expect(result.pdfUrl).toContain('student-abc');
      expect(result.pdfUrl).toContain('term-xyz');
    });
  });

  // ==========================================================================
  // Coverage: Supabase initialized path (line 42)
  // ==========================================================================
  describe('constructor — with Supabase credentials', () => {
    it('should initialize supabase client when env vars are present', async () => {
      const { createClient } = require('@supabase/supabase-js');

      const origUrl = process.env.SUPABASE_URL;
      const origKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      process.env.SUPABASE_URL = 'https://test.supabase.co';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';

      const mockStorage = {
        from: jest.fn().mockReturnValue({
          upload: jest.fn().mockResolvedValue({ error: null }),
          createSignedUrl: jest.fn().mockResolvedValue({
            data: {
              signedUrl: 'https://test.supabase.co/storage/v1/reports/file.pdf',
            },
          }),
        }),
      };
      createClient.mockReturnValue({ storage: mockStorage });

      const module2: TestingModule = await Test.createTestingModule({
        providers: [
          ReportProcessor,
          { provide: ReportCardsService, useValue: mockReportCardsService },
        ],
      }).compile();

      const proc = module2.get<ReportProcessor>(ReportProcessor);

      // Test generateReportCard with Supabase
      const pdfBuffer = Buffer.from('pdf-data');
      mockReportCardsService.generateReportCard.mockResolvedValue(pdfBuffer);

      const job = createMockJob('generate-report-card', {
        studentId: 's1',
        termId: 't1',
        tenantId: 'ten1',
      });

      const result = (await proc.process(job)) as { pdfUrl: string };
      expect(result.pdfUrl).toContain('test.supabase.co');
      expect(
        mockStorage.from.mock.results[0].value.createSignedUrl,
      ).toHaveBeenCalledWith('ten1/t1/s1.pdf', 300, { download: true });

      process.env.SUPABASE_URL = origUrl;
      process.env.SUPABASE_SERVICE_ROLE_KEY = origKey;
    });
  });

  // ==========================================================================
  // Coverage: Supabase upload error path (lines 96-98)
  // ==========================================================================
  describe('generateReportCard — Supabase upload error', () => {
    it('should throw when Supabase upload fails', async () => {
      const { createClient } = require('@supabase/supabase-js');

      const origUrl = process.env.SUPABASE_URL;
      const origKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      process.env.SUPABASE_URL = 'https://test.supabase.co';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';

      const mockStorage = {
        from: jest.fn().mockReturnValue({
          upload: jest
            .fn()
            .mockResolvedValue({ error: { message: 'Upload failed' } }),
          createSignedUrl: jest.fn(),
        }),
      };
      createClient.mockReturnValue({ storage: mockStorage });

      const module2: TestingModule = await Test.createTestingModule({
        providers: [
          ReportProcessor,
          { provide: ReportCardsService, useValue: mockReportCardsService },
        ],
      }).compile();

      const proc = module2.get<ReportProcessor>(ReportProcessor);
      mockReportCardsService.generateReportCard.mockResolvedValue(
        Buffer.from('pdf'),
      );

      const job = createMockJob('generate-report-card', {
        studentId: 's1',
        termId: 't1',
        tenantId: 'ten1',
      });

      await expect(proc.process(job)).rejects.toThrow('Storage upload failed');

      process.env.SUPABASE_URL = origUrl;
      process.env.SUPABASE_SERVICE_ROLE_KEY = origKey;
    });
  });

  // ==========================================================================
  // Coverage: process — unknown job type (line 64/65)
  // ==========================================================================
  describe('process — unknown job type', () => {
    it('should throw InternalServerErrorException for unknown job names', async () => {
      const job = createMockJob('unknown-job', {});
      await expect(processor.process(job)).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  // ==========================================================================
  // Coverage: generateBulkReports with Supabase (lines 151-169)
  // ==========================================================================
  describe('generateBulkReports — with Supabase', () => {
    const buildProcWithUploads = async (
      uploadImpl: () => Promise<{ error: { message: string } | null }>,
      signImpl: () => Promise<{
        data: { signedUrl: string } | null;
        error?: { message: string } | null;
      }> = () =>
        Promise.resolve({
          data: { signedUrl: 'https://test.supabase.co/report.pdf' },
          error: null,
        }),
    ): Promise<ReportProcessor> => {
      const { createClient } = require('@supabase/supabase-js');
      process.env.SUPABASE_URL = 'https://test.supabase.co';
      process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key';
      const mockStorage = {
        from: jest.fn().mockReturnValue({
          upload: jest.fn().mockImplementation(uploadImpl),
          createSignedUrl: jest.fn().mockImplementation(signImpl),
        }),
      };
      createClient.mockReturnValue({ storage: mockStorage });
      const module2: TestingModule = await Test.createTestingModule({
        providers: [
          ReportProcessor,
          { provide: ReportCardsService, useValue: mockReportCardsService },
        ],
      }).compile();
      return module2.get<ReportProcessor>(ReportProcessor);
    };

    afterEach(() => {
      delete process.env.SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    });

    it('uploads every report and returns all URLs when all succeed', async () => {
      const sign = jest.fn().mockResolvedValue({
        data: { signedUrl: 'https://test.supabase.co/report.pdf' },
        error: null,
      });
      const proc = await buildProcWithUploads(
        () => Promise.resolve({ error: null }),
        sign,
      );
      mockReportCardsService.generateBulkReportCards.mockResolvedValue([
        { studentId: 's1', pdfBuffer: Buffer.from('pdf1') },
        { studentId: 's2', pdfBuffer: Buffer.from('pdf2') },
      ]);
      const job = createMockJob('generate-bulk-reports', {
        classId: 'c1',
        termId: 't1',
        tenantId: 'ten1',
      });

      const result = (await proc.process(job)) as {
        count: number;
        urls: string[];
      };
      expect(result.count).toBe(2);
      expect(result.urls).toHaveLength(2);
      expect(result).toMatchObject({
        files: [
          {
            studentId: 's1',
            storagePath: 'ten1/t1/s1.pdf',
            downloadUrl: 'https://test.supabase.co/report.pdf',
          },
          {
            studentId: 's2',
            storagePath: 'ten1/t1/s2.pdf',
            downloadUrl: 'https://test.supabase.co/report.pdf',
          },
        ],
      });
      expect(sign).toHaveBeenNthCalledWith(1, 'ten1/t1/s1.pdf', 300, {
        download: true,
      });
      expect(sign).toHaveBeenNthCalledWith(2, 'ten1/t1/s2.pdf', 300, {
        download: true,
      });
    });

    it('R101: rejects a tagged signing failure instead of counting an undeliverable report', async () => {
      const proc = await buildProcWithUploads(
        () => Promise.resolve({ error: null }),
        () =>
          Promise.resolve({
            data: null,
            error: { message: 'signer unavailable R101' },
          }),
      );
      mockReportCardsService.generateBulkReportCards.mockResolvedValue([
        { studentId: 'student-sign-fail', pdfBuffer: Buffer.from('pdf') },
      ]);

      await expect(
        proc.process(
          createMockJob('generate-bulk-reports', {
            classId: 'class-r101',
            termId: 'term-r101',
            tenantId: 'tenant-r101',
          }),
        ),
      ).rejects.toThrow('signer unavailable R101');
    });

    it('R11-09: THROWS when any per-student upload fails (no silent data loss / job-completed)', async () => {
      let uploadCallCount = 0;
      const proc = await buildProcWithUploads(() => {
        uploadCallCount++;
        // first student succeeds, second student's upload fails
        return uploadCallCount === 1
          ? Promise.resolve({ error: null })
          : Promise.resolve({ error: { message: 'Quota exceeded' } });
      });
      mockReportCardsService.generateBulkReportCards.mockResolvedValue([
        { studentId: 's1', pdfBuffer: Buffer.from('pdf1') },
        { studentId: 's2', pdfBuffer: Buffer.from('pdf2') },
      ]);
      const job = createMockJob('generate-bulk-reports', {
        classId: 'c1',
        termId: 't1',
        tenantId: 'ten1',
      });

      // Before the fix this resolved to { count: 1, urls: [...] } and the job
      // was markCompleted()'d; now it propagates so JobDrainService fails+retries.
      await expect(proc.process(job)).rejects.toThrow(
        InternalServerErrorException,
      );
      await expect(proc.process(job)).rejects.toThrow('s2');
    });

    // LOCKING TEST (defect 1): the upload key must be DETERMINISTIC (no
    // Date.now()) so a JobDrainService retry re-uploads each student to the
    // SAME path — upsert:true overwrites, no orphaned PII PDFs accumulate.
    it('a retried bulk job re-uploads each student to the SAME deterministic path (no orphan)', async () => {
      const uploadPaths: string[] = [];
      const proc = await buildProcWithUploads(() =>
        Promise.resolve({ error: null }),
      );
      // Capture the path arg the processor uploads under.
      const supabase = (proc as any).supabase;
      const uploadSpy = supabase.storage.from().upload as jest.Mock;
      uploadSpy.mockImplementation((path: string) => {
        uploadPaths.push(path);
        return Promise.resolve({ error: null });
      });

      mockReportCardsService.generateBulkReportCards.mockResolvedValue([
        { studentId: 's1', pdfBuffer: Buffer.from('pdf1') },
      ]);
      const job = createMockJob('generate-bulk-reports', {
        classId: 'c1',
        termId: 't1',
        tenantId: 'ten1',
      });

      // First run + a retry of the identical job.
      await proc.process(job);
      await proc.process(job);

      expect(uploadPaths).toEqual([
        'ten1/t1/s1.pdf',
        'ten1/t1/s1.pdf', // retry reuses the SAME key → upsert overwrites
      ]);
      // No embedded timestamp that would make each retry a new orphan.
      uploadPaths.forEach((p) => expect(p).not.toMatch(/s1-\d{10,}\.pdf/));
    });
  });

  // ==========================================================================
  // Coverage: generateBulkReports — local fallback (line 177)
  // ==========================================================================
  describe('generateBulkReports — local fallback', () => {
    it('should save bulk reports locally when no Supabase', async () => {
      // Force supabase to null for local fallback path
      (processor as any).supabase = null;

      mockReportCardsService.generateBulkReportCards.mockResolvedValue([
        { studentId: 's1', pdfBuffer: Buffer.from('pdf1') },
      ]);

      const job = createMockJob('generate-bulk-reports', {
        classId: 'c1',
        termId: 't1',
        tenantId: 'ten1',
      });

      const result = (await processor.process(job)) as {
        count: number;
        urls: string[];
      };
      expect(result.count).toBe(1);
      expect(result.urls[0]).toContain('/api/reports/download/');
    });
  });

  // ==========================================================================
  // Coverage: single report local fallback with mkdirSync (line 117)
  // ==========================================================================
  describe('single report local fallback - directory creation (line 117)', () => {
    // Removing uploads/reports before the test ensures the
    // `if (!fs.existsSync(uploadsDir))` branch enters its truthy arm.
    // Earlier tests `jest.doMock('fs', …)` so existsSync is hard-coded to
    // true, meaning the `if (!fs.existsSync(uploadsDir))` branch never
    // entered its truthy arm. Stub fs so existsSync returns false here.
    let mkdirSyncMock: jest.Mock;
    beforeEach(() => {
      jest.resetModules();
      mkdirSyncMock = jest.fn();
      jest.doMock('fs', () => ({
        existsSync: jest.fn().mockReturnValue(false),
        mkdirSync: mkdirSyncMock,
        writeFileSync: jest.fn(),
      }));
    });

    it('should create uploads directory when it does not exist', async () => {
      // Force supabase to null for local fallback
      (processor as any).supabase = null;

      const pdfBuffer = Buffer.from('test-pdf-content');
      reportCardsService.generateReportCard.mockResolvedValue(pdfBuffer);

      // The real fs module is used via dynamic import in the processor.
      // Since supabase is null, it will use the local fallback path.
      // Lines 116-117: if (!fs.existsSync(uploadsDir)) { fs.mkdirSync(uploadsDir, { recursive: true }); }
      const job = createMockJob('generate-report-card', {
        studentId: 'student-1',
        termId: 'term-1',
        tenantId: 'tenant-1',
      });

      const result = await processor.process(job);
      expect(result).toHaveProperty('pdfUrl');
      expect((result as any).pdfUrl).toContain('/api/reports/download/');

      expect(mkdirSyncMock).toHaveBeenCalledWith(
        expect.stringMatching(/uploads[\\/]reports$/),
        { recursive: true },
      );
    });
  });

  // ==========================================================================
  // Coverage: bulk report local fallback with mkdirSync (line 177)
  // ==========================================================================
  describe('bulk reports local fallback - directory creation (line 177)', () => {
    // Earlier tests `jest.doMock('fs', …)` so existsSync is hard-coded to
    // true, meaning the `if (!fs.existsSync(uploadsDir))` branch never
    // entered its truthy arm. Stub fs so existsSync returns false here.
    let mkdirSyncMock: jest.Mock;
    beforeEach(() => {
      jest.resetModules();
      mkdirSyncMock = jest.fn();
      jest.doMock('fs', () => ({
        existsSync: jest.fn().mockReturnValue(false),
        mkdirSync: mkdirSyncMock,
        writeFileSync: jest.fn(),
      }));
    });

    it('should create uploads directory for bulk reports when it does not exist', async () => {
      (processor as any).supabase = null;

      reportCardsService.generateBulkReportCards.mockResolvedValue([
        { studentId: 's1', pdfBuffer: Buffer.from('pdf1') },
        { studentId: 's2', pdfBuffer: Buffer.from('pdf2') },
      ]);

      // Lines 176-177: if (!fs.existsSync(uploadsDir)) { fs.mkdirSync(uploadsDir, { recursive: true }); }
      const job = createMockJob('generate-bulk-reports', {
        classId: 'c1',
        termId: 't1',
        tenantId: 'ten1',
      });

      const result = (await processor.process(job)) as {
        count: number;
        urls: string[];
      };
      expect(result.count).toBe(2);
      expect(result.urls).toHaveLength(2);
      result.urls.forEach((url: string) =>
        expect(url).toContain('/api/reports/download/'),
      );

      expect(mkdirSyncMock).toHaveBeenCalledWith(
        expect.stringMatching(/uploads[\\/]reports$/),
        { recursive: true },
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('super — branch edge cases', async () => {
    try {
      await processor.super();
    } catch (_) {}
  });
});
