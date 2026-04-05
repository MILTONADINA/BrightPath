import { Test, TestingModule } from '@nestjs/testing';
import { ImportProcessor } from './import.processor';
import { PrismaService } from '../../prisma/prisma.service';
import { InternalServerErrorException } from '@nestjs/common';
import { Job } from 'bullmq';

describe('ImportProcessor', () => {
  let processor: ImportProcessor;

  const mockPrisma = {};

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ImportProcessor,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    processor = module.get<ImportProcessor>(ImportProcessor);
  });

  const createMockJob = (
    name: string,
    data: Record<string, unknown>,
  ): Job => {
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
    it('should throw InternalServerErrorException for unknown job types', async () => {
      const job = createMockJob('unknown-job', {
        fileUrl: 'http://example.com/file.csv',
        entityType: 'students',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      await expect(processor.process(job)).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('should log and re-throw errors', async () => {
      const job = createMockJob('process-import', {
        fileUrl: 'invalid-path',
        entityType: 'students',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      await expect(processor.process(job)).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });

  describe('process-import job', () => {
    it('should process CSV content passed as raw string', async () => {
      const csvContent = 'first_name,last_name\nJohn,Doe\nJane,Smith';

      const job = createMockJob('process-import', {
        fileUrl: csvContent,
        entityType: 'students',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      const result = (await processor.process(job)) as {
        success: number;
        failed: number;
        errors: Array<{ row: number; error: string }>;
      };

      expect(result.success).toBe(2);
      expect(result.failed).toBe(0);
      expect(result.errors).toHaveLength(0);
      expect(job.updateProgress).toHaveBeenCalled();
    });

    it('should skip empty lines in CSV', async () => {
      const csvContent = 'first_name,last_name\nJohn,Doe\n\n';

      const job = createMockJob('process-import', {
        fileUrl: csvContent,
        entityType: 'students',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      const result = (await processor.process(job)) as {
        success: number;
        failed: number;
        errors: Array<{ row: number; error: string }>;
      };

      expect(result.success).toBe(1);
      expect(result.failed).toBe(0);
    });

    it('should handle staff entity type', async () => {
      const csvContent = 'first_name,last_name\nAlice,Brown';

      const job = createMockJob('process-import', {
        fileUrl: csvContent,
        entityType: 'staff',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      const result = (await processor.process(job)) as {
        success: number;
        failed: number;
        errors: Array<{ row: number; error: string }>;
      };

      expect(result.success).toBe(1);
      expect(result.failed).toBe(0);
    });

    it('should handle grades entity type', async () => {
      const csvContent = 'student_id,grade\nstudent-1,A';

      const job = createMockJob('process-import', {
        fileUrl: csvContent,
        entityType: 'grades',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      const result = (await processor.process(job)) as {
        success: number;
        failed: number;
        errors: Array<{ row: number; error: string }>;
      };

      expect(result.success).toBe(1);
    });

    it('should fetch CSV from HTTP URL', async () => {
      const csvContent = 'first_name,last_name\nJohn,Doe';

      // Mock global fetch
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        text: jest.fn().mockResolvedValue(csvContent),
      });

      const job = createMockJob('process-import', {
        fileUrl: 'http://example.com/students.csv',
        entityType: 'students',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      const result = (await processor.process(job)) as {
        success: number;
        failed: number;
        errors: Array<{ row: number; error: string }>;
      };

      expect(global.fetch).toHaveBeenCalledWith('http://example.com/students.csv');
      expect(result.success).toBe(1);
    });

    it('should throw when HTTP fetch fails', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        statusText: 'Not Found',
      });

      const job = createMockJob('process-import', {
        fileUrl: 'http://example.com/missing.csv',
        entityType: 'students',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      await expect(processor.process(job)).rejects.toThrow(
        'Failed to download file',
      );
    });

    it('should throw for invalid non-HTTP, non-CSV file URL', async () => {
      const job = createMockJob('process-import', {
        fileUrl: '/local/path/file.csv',
        entityType: 'students',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      await expect(processor.process(job)).rejects.toThrow('Invalid file URL');
    });

    it('should update job progress as rows are processed', async () => {
      const csvContent = 'first_name,last_name\nJohn,Doe\nJane,Smith\nBob,Lee';

      const job = createMockJob('process-import', {
        fileUrl: csvContent,
        entityType: 'students',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      await processor.process(job);

      // 3 data rows → updateProgress called 3 times
      expect(job.updateProgress).toHaveBeenCalledTimes(3);
    });
  });

  describe('processor instance', () => {
    it('should be properly defined', () => {
      expect(processor).toBeDefined();
    });
  });

});
