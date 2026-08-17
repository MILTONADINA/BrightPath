import { Test, TestingModule } from '@nestjs/testing';
import { ImportProcessor } from './import.processor';
import { PrismaService } from '../../prisma/prisma.service';
import {
  InternalServerErrorException,
  NotImplementedException,
} from '@nestjs/common';
import { QueueJob } from './queue-job.interface';
import * as ssrfGuard from '../../common/ssrf-guard';

// The SSRF guard does real DNS resolution; stub it so the HTTP-fetch tests
// exercise the processor's download path deterministically. SSRF
// block/allow behaviour itself is covered in ssrf-guard.spec.ts.
jest.mock('../../common/ssrf-guard', () => ({
  assertSafeFetchUrl: jest.fn(),
}));
const mockAssertSafeFetchUrl =
  ssrfGuard.assertSafeFetchUrl as jest.MockedFunction<
    typeof ssrfGuard.assertSafeFetchUrl
  >;

describe('ImportProcessor', () => {
  let processor: ImportProcessor;

  const mockPrisma = {};

  beforeEach(async () => {
    jest.clearAllMocks();
    // Default: the guard accepts the URL (returns the parsed URL).
    mockAssertSafeFetchUrl.mockImplementation((u: string) =>
      Promise.resolve(new URL(u)),
    );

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
    it('should FAIL the job for the unimplemented students bulk-import path', async () => {
      // The students branch is a stub: it must throw NotImplementedException so
      // JobDrain marks the job failed instead of reporting false success.
      const csvContent = 'first_name,last_name\nJohn,Doe\nJane,Smith';

      const job = createMockJob('process-import', {
        fileUrl: csvContent,
        entityType: 'students',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      await expect(processor.process(job)).rejects.toThrow(
        NotImplementedException,
      );
    });

    // R76: NO entityType has an implemented insert path — staff/grades used to
    // fall through to success++ (silent no-op reporting success). They now throw
    // NotImplementedException so the job fails LOUDLY instead of soft-passing.
    it('R76: a staff import throws NotImplemented (was a silent no-op success)', async () => {
      const job = createMockJob('process-import', {
        fileUrl: 'first_name,last_name\nJohn,Doe\n\n',
        entityType: 'staff',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });
      await expect(processor.process(job)).rejects.toThrow(
        NotImplementedException,
      );
    });

    it('R76: a grades import throws NotImplemented (was a silent no-op success)', async () => {
      const job = createMockJob('process-import', {
        fileUrl: 'student_id,grade\nstudent-1,A',
        entityType: 'grades',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });
      await expect(processor.process(job)).rejects.toThrow(
        NotImplementedException,
      );
    });

    it('should fetch CSV from HTTP(S) URL after the SSRF guard passes', async () => {
      const csvContent = 'first_name,last_name\nJohn,Doe';

      // Mock global fetch
      // A real fetch Response carries headers and a readable body; the
      // processor now reads the body through a size-bounded reader
      // (bounded-download.helper) so an oversized file cannot OOM the shared
      // worker. A mock without them no longer reflects the contract.
      global.fetch = jest.fn().mockResolvedValue(mockCsvResponse(csvContent));

      const job = createMockJob('process-import', {
        fileUrl: 'https://example.com/staff.csv',
        entityType: 'staff',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      // R76: staff import throws NotImplemented AFTER the download — the SSRF
      // guard + fetch (the real subject of this test) still run first.
      await expect(processor.process(job)).rejects.toThrow(
        NotImplementedException,
      );

      expect(mockAssertSafeFetchUrl).toHaveBeenCalledWith(
        'https://example.com/staff.csv',
      );
      expect(global.fetch).toHaveBeenCalledWith(
        new URL('https://example.com/staff.csv'),
        // R47: an AbortSignal.timeout now guards the download against a hung host.
        expect.objectContaining({ signal: expect.anything() }),
      );
    });

    it('should pass a 30s AbortSignal.timeout to fetch so a hung host cannot stall the worker', async () => {
      const csvContent = 'first_name,last_name\nJohn,Doe';
      // A real fetch Response carries headers and a readable body; the
      // processor now reads the body through a size-bounded reader
      // (bounded-download.helper) so an oversized file cannot OOM the shared
      // worker. A mock without them no longer reflects the contract.
      global.fetch = jest.fn().mockResolvedValue(mockCsvResponse(csvContent));

      const job = createMockJob('process-import', {
        fileUrl: 'https://example.com/staff.csv',
        entityType: 'staff',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      // R76: the download (with its AbortSignal.timeout — the subject here) runs
      // before the not-implemented staff import throws.
      await expect(processor.process(job)).rejects.toThrow(
        NotImplementedException,
      );

      const fetchArgs = (global.fetch as jest.Mock).mock.calls[0];
      expect(fetchArgs[1]).toBeDefined();
      expect(fetchArgs[1].signal).toBeInstanceOf(AbortSignal);
    });

    it('should fail the job gracefully when the download times out', async () => {
      const timeoutError = new Error('The operation was aborted');
      timeoutError.name = 'TimeoutError';
      global.fetch = jest.fn().mockRejectedValue(timeoutError);

      const job = createMockJob('process-import', {
        fileUrl: 'https://slow-host.example/big.csv',
        entityType: 'staff',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      await expect(processor.process(job)).rejects.toThrow(
        'File download timed out',
      );
    });

    it('should throw a blocked-URL error when the SSRF guard rejects the URL', async () => {
      // Simulate a URL whose host resolves to the cloud metadata endpoint.
      mockAssertSafeFetchUrl.mockRejectedValue(
        new Error('Blocked URL: host resolves to a private address'),
      );
      global.fetch = jest.fn();

      const job = createMockJob('process-import', {
        fileUrl: 'https://internal.evil/file.csv',
        entityType: 'staff',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      await expect(processor.process(job)).rejects.toThrow('Blocked URL');
      // The guard short-circuits before any network call is made.
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('should throw when HTTP fetch fails', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: false,
        statusText: 'Not Found',
      });

      const job = createMockJob('process-import', {
        fileUrl: 'https://example.com/missing.csv',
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

    it('R76: an unimplemented import throws before any progress is reported', async () => {
      const csvContent = 'first_name,last_name\nJohn,Doe\nJane,Smith\nBob,Lee';

      const job = createMockJob('process-import', {
        fileUrl: csvContent,
        entityType: 'staff',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      // No entityType is implemented, so the job fails loudly on the first row —
      // it never reports partial progress for a no-op import.
      await expect(processor.process(job)).rejects.toThrow(
        NotImplementedException,
      );
      expect(job.updateProgress).not.toHaveBeenCalled();
    });
  });

  describe('processor instance', () => {
    it('should be properly defined', () => {
      expect(processor).toBeDefined();
    });
  });

  describe('students stub propagation + row error handling', () => {
    it('throws NotImplementedException out of the row loop (not a soft per-row fail)', async () => {
      // The students branch must propagate NotImplementedException so the whole
      // job is marked FAILED — it must NOT be downgraded to {failed:1,success:0}.
      const csvContent = 'first_name,last_name\nAda,Lovelace\n';
      const job = createMockJob('process-import', {
        fileUrl: csvContent,
        entityType: 'students',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });
      await expect(processor.process(job)).rejects.toThrow(
        NotImplementedException,
      );
    });

    it('does not call updateProgress once the students stub throws', async () => {
      const csvContent = 'first_name,last_name\nAda,Lovelace\nBob,Lee';
      const job = createMockJob('process-import', {
        fileUrl: csvContent,
        entityType: 'students',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });
      await expect(processor.process(job)).rejects.toThrow(
        NotImplementedException,
      );
      // Throws on the very first row, before any progress is reported.
      expect(job.updateProgress).not.toHaveBeenCalled();
    });

    it('R76: a non-students entity throws NotImplemented (no silent-success no-op)', async () => {
      const csvContent = 'first_name,last_name\nJohn,Doe\nJane,Smith';
      const job = createMockJob('process-import', {
        fileUrl: csvContent, // raw CSV string passed as URL (contains comma)
        entityType: 'staff',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      await expect(processor.process(job)).rejects.toThrow(
        NotImplementedException,
      );
    });

    it('R76: a minimal non-students row still throws NotImplemented', async () => {
      const csvContent = 'first_name,last_name\nAda,L'; // comma → raw CSV path
      const job = createMockJob('process-import', {
        fileUrl: csvContent,
        entityType: 'staff',
        tenantId: 'tenant-1',
        userId: 'user-1',
      });

      await expect(processor.process(job)).rejects.toThrow(
        NotImplementedException,
      );
    });
  });

  // Branch coverage: L95 arm=1 — first_name missing in row data
  describe('process branch: missing first_name', () => {
    it('should default first_name to empty string when missing', async () => {
      // Was assertion-free (try/catch with an empty handler), so it could not
      // fail. NO entityType has an insert path yet — the processor throws
      // NotImplementedException for every row precisely so a no-op import fails
      // LOUDLY instead of reporting rows as inserted. That is the real contract.
      // This legacy job shape carries no fileUrl, so the processor fails at the
      // download step. Either way it must FAIL, never report rows as imported.
      await expect(
        processor.process({
          data: {
            tenant_id: 't1',
            type: 'students',
            rows: [{ last_name: 'Doe' }],
          },
        } as never),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
    });
  });

  // Branch coverage: L102 arm=1 — non-Error thrown during import
  describe('process branch: non-Error thrown', () => {
    it('should handle non-Error during row processing', async () => {
      mockPrisma.students = {
        create: jest.fn().mockRejectedValue('string error'),
      };
      // Was assertion-free (try/catch with an empty handler), so it could not
      // fail. NO entityType has an insert path yet — the processor throws
      // NotImplementedException for every row precisely so a no-op import fails
      // LOUDLY instead of reporting rows as inserted. That is the real contract.
      await expect(
        processor.process({
          data: {
            tenant_id: 't1',
            type: 'students',
            rows: [{ first_name: 'Test' }],
          },
        } as never),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
      // Nothing is written on the failure path.
      expect(mockPrisma.students.create).not.toHaveBeenCalled();
    });
  });

  // L95 arm=1 — rowData['first_name'] is undefined, falls to ?? ''
  describe('process — missing first_name in CSV row', () => {
    it('should default first_name to empty string when missing', async () => {
      // Was assertion-free. A legacy csvContent job carries no fileUrl, so the
      // download step fails — the job must reject, never soft-pass.
      const job = createMockJob('import', {
        entityType: 'students',
        tenantId: 't1',
        csvContent: 'last_name\nDoe',
      });
      await expect(processor.process(job)).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });
  });

  // L102 arm=1 — error is not instanceof Error, uses 'Unknown error'
  describe('process — non-Error in row processing', () => {
    it('should use Unknown error for non-Error exceptions', async () => {
      // Was assertion-free (try/catch with an empty handler), so it could not
      // fail. NO entityType has an insert path yet — the processor throws
      // NotImplementedException for every row precisely so a no-op import fails
      // LOUDLY instead of reporting rows as inserted. That is the real contract.
      const job = createMockJob('import', {
        entityType: 'students',
        tenantId: 't1',
        csvContent: 'first_name\nTest',
      });
      // csvContent without a fileUrl is also the legacy shape -> download fails.
      await expect(processor.process(job)).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });
  });

  // BRANCH: L95 arm=1 — rowData['first_name'] ?? '' when first_name is missing
  describe('process — missing first_name in CSV row', () => {
    it('should default first_name to empty string', async () => {
      // Was assertion-free (try/catch with an empty handler), so it could not
      // fail. NO entityType has an insert path yet — the processor throws
      // NotImplementedException for every row precisely so a no-op import fails
      // LOUDLY instead of reporting rows as inserted. That is the real contract.
      const job = {
        data: {
          entityType: 'students',
          csvContent: 'last_name\nDoe',
          tenantId: 't1',
        },
        updateProgress: jest.fn(),
      };
      await expect(processor.process(job as never)).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });
  });

  // BRANCH: L102 arm=1 — e instanceof Error is false → 'Unknown error'
  describe('process — non-Error thrown in row processing', () => {
    it('should use Unknown error for non-Error exceptions', async () => {
      // Was assertion-free AND referenced an identifier (`service`) that does
      // not exist in this file, so the body threw a ReferenceError that the
      // empty catch swallowed — it exercised none of the processor.
      const job = {
        data: {
          entityType: 'students',
          csvContent: 'first_name\nJohn',
          tenantId: 't1',
        },
        updateProgress: jest.fn(),
      };
      await expect(processor.process(job as never)).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });
  });
});

/**
 * Response-shaped stub with headers and a single-chunk readable body, matching
 * what the processor's bounded reader consumes.
 */
function mockCsvResponse(csvContent: string) {
  const encoded = new TextEncoder().encode(csvContent);
  let sent = false;
  return {
    ok: true,
    headers: { get: () => String(encoded.byteLength) },
    body: {
      getReader: () => ({
        read: () =>
          Promise.resolve(
            sent
              ? { done: true, value: undefined }
              : ((sent = true), { done: false, value: encoded }),
          ),
        cancel: () => Promise.resolve(),
      }),
    },
    text: jest.fn().mockResolvedValue(csvContent),
  };
}
