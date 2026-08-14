import {
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JobResultService } from './job-result.service';

describe('JobResultService', () => {
  const findFirst = jest.fn();
  const prisma = { job_queue: { findFirst } };
  let service: JobResultService;

  const manifest = {
    count: 1,
    urls: ['https://download.test/student-r101.pdf'],
    files: [
      {
        studentId: 'student-r101',
        storagePath: 'tenant-r101/term-r101/student-r101.pdf',
        downloadUrl: 'https://download.test/student-r101.pdf',
      },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new JobResultService(prisma as unknown as PrismaService);
  });

  it('returns the tagged durable manifest for a completed tenant job', async () => {
    findFirst.mockResolvedValue({
      id: 'job-r101',
      status: 'completed',
      payload: { classId: 'class-r101', result: manifest },
      last_error: null,
    });

    await expect(
      service.getReportResult('job-r101', 'tenant-r101'),
    ).resolves.toEqual({
      jobId: 'job-r101',
      status: 'completed',
      result: manifest,
      error: null,
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'job-r101',
          tenant_id: 'tenant-r101',
          queue: 'report',
          name: 'generate-bulk-reports',
        },
      }),
    );
  });

  it.each(['pending', 'processing'])(
    '%s is distinct from an empty result',
    async (status) => {
      findFirst.mockResolvedValue({
        id: 'job-r101',
        status,
        payload: { classId: 'class-r101' },
        last_error: null,
      });

      await expect(
        service.getReportResult('job-r101', 'tenant-r101'),
      ).resolves.toEqual({
        jobId: 'job-r101',
        status,
        result: null,
        error: null,
      });
    },
  );

  it('surfaces a permanently failed job with its tagged error', async () => {
    findFirst.mockResolvedValue({
      id: 'job-r101',
      status: 'failed',
      payload: { classId: 'class-r101' },
      last_error: 'signer unavailable R101',
    });

    await expect(
      service.getReportResult('job-r101', 'tenant-r101'),
    ).resolves.toEqual({
      jobId: 'job-r101',
      status: 'failed',
      result: null,
      error: 'signer unavailable R101',
    });
  });

  it('preserves a genuine completed zero-report manifest', async () => {
    findFirst.mockResolvedValue({
      id: 'job-empty',
      status: 'completed',
      payload: { result: { count: 0, urls: [], files: [] } },
      last_error: null,
    });

    await expect(
      service.getReportResult('job-empty', 'tenant-r101'),
    ).resolves.toMatchObject({
      status: 'completed',
      result: { count: 0, urls: [], files: [] },
    });
  });

  it('rejects a legacy completed row that has no durable result', async () => {
    findFirst.mockResolvedValue({
      id: 'job-broken',
      status: 'completed',
      payload: { classId: 'class-r101' },
      last_error: null,
    });

    await expect(
      service.getReportResult('job-broken', 'tenant-r101'),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
  });

  it('keeps a truly missing tenant-scoped job as not found', async () => {
    findFirst.mockResolvedValue(null);
    await expect(
      service.getReportResult('missing-job', 'tenant-r101'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('denies a caller without tenant context before querying', async () => {
    await expect(
      service.getReportResult('job-r101', null),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('propagates a database outage instead of returning an empty result', async () => {
    findFirst.mockRejectedValue(new Error('job DB unavailable R101'));
    await expect(
      service.getReportResult('job-r101', 'tenant-r101'),
    ).rejects.toThrow('job DB unavailable R101');
  });
});
