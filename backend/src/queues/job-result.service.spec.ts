import {
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { JobResultService } from './job-result.service';
import { APP_ROLES } from '../auth/app-roles';
import { PUBLIC_QUEUE_FAILURE_MESSAGE } from './queue-public-error.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

describe('JobResultService', () => {
  const findFirst = jest.fn();
  const prisma = staffedAt(
    {
      job_queue: { findFirst },
      class_sections: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'class-r101',
          class_id: 'parent-class-r101',
          class_teacher_id: null,
          classes: { organization_id: 'school-1' },
          programs: null,
        }),
      },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([
          { role: APP_ROLES.ADMIN, organization_id: null },
          { role: APP_ROLES.TEACHER, organization_id: null },
        ]),
      },
      staff: { findFirst: jest.fn() },
      // FR-011: the job's class resolves to its school inside the tenant; the
      // caller's tenant-wide capability row covers it.
      classes: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: null }),
      },
      timetable_entries: { findFirst: jest.fn() },
      class_subjects: { findFirst: jest.fn() },
      subject_assignments: { findFirst: jest.fn() },
    },
    'school-1',
  );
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

  const getAsAdmin = (jobId: string, tenantId = 'tenant-r101') =>
    service.getReportResult(jobId, tenantId, 'admin-r101', [APP_ROLES.ADMIN]);

  it('returns the tagged durable manifest for a completed tenant job', async () => {
    findFirst.mockResolvedValue({
      id: 'job-r101',
      status: 'completed',
      payload: { classId: 'class-r101', result: manifest },
      last_error: null,
      organization_id: null, // job row carries its school (FR-011)
    });

    await expect(getAsAdmin('job-r101')).resolves.toEqual({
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
        organization_id: null, // job row carries its school (FR-011)
      });

      await expect(getAsAdmin('job-r101')).resolves.toEqual({
        jobId: 'job-r101',
        status,
        result: null,
        error: null,
        error_code: null,
      });
    },
  );

  it('surfaces a permanently failed job without exposing its raw error', async () => {
    findFirst.mockResolvedValue({
      id: 'job-r101',
      status: 'failed',
      payload: { classId: 'class-r101' },
      last_error: 'signer unavailable R101',
      organization_id: null, // job row carries its school (FR-011)
    });

    await expect(getAsAdmin('job-r101')).resolves.toEqual({
      jobId: 'job-r101',
      status: 'failed',
      result: null,
      error: PUBLIC_QUEUE_FAILURE_MESSAGE,
      // FR-011: only the registered error code accompanies the public message.
      error_code: 'JOB.EXECUTION.FAILED',
    });
    expect(JSON.stringify(await getAsAdmin('job-r101'))).not.toContain(
      'signer unavailable R101',
    );
  });

  it('preserves a genuine completed zero-report manifest', async () => {
    findFirst.mockResolvedValue({
      id: 'job-empty',
      status: 'completed',
      payload: {
        classId: 'class-r101',
        result: { count: 0, urls: [], files: [] },
      },
      last_error: null,
      organization_id: null, // job row carries its school (FR-011)
    });

    await expect(getAsAdmin('job-empty')).resolves.toMatchObject({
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
      organization_id: null, // job row carries its school (FR-011)
    });

    await expect(getAsAdmin('job-broken')).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
  });

  it('keeps a truly missing tenant-scoped job as not found', async () => {
    findFirst.mockResolvedValue(null);
    await expect(getAsAdmin('missing-job')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('denies a caller without tenant context before querying', async () => {
    await expect(
      service.getReportResult('job-r101', null, 'admin-r101', [
        APP_ROLES.ADMIN,
      ]),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(findFirst).not.toHaveBeenCalled();
  });

  it('propagates a database outage instead of returning an empty result', async () => {
    findFirst.mockRejectedValue(new Error('job DB unavailable R101'));
    await expect(getAsAdmin('job-r101')).rejects.toThrow(
      'job DB unavailable R101',
    );
  });

  it('denies an unassigned teacher before returning signed URLs', async () => {
    findFirst.mockResolvedValue({
      id: 'job-r101',
      status: 'completed',
      payload: { classId: 'class-r101', result: manifest },
      last_error: null,
      organization_id: null, // job row carries its school (FR-011)
    });
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-unassigned' });
    prisma.classes.findFirst.mockResolvedValue({ class_teacher_id: null });
    prisma.timetable_entries.findFirst.mockResolvedValue(null);
    prisma.class_subjects.findFirst.mockResolvedValue(null);

    await expect(
      service.getReportResult('job-r101', 'tenant-r101', 'teacher-other', [
        APP_ROLES.TEACHER,
      ]),
    ).rejects.toThrow('classes you teach');
  });

  it('preserves result access for an assigned subject teacher', async () => {
    findFirst.mockResolvedValue({
      id: 'job-r101',
      status: 'completed',
      payload: { classId: 'class-r101', result: manifest },
      last_error: null,
      organization_id: null, // job row carries its school (FR-011)
    });
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-subject' });
    prisma.classes.findFirst.mockResolvedValue({ class_teacher_id: null });
    prisma.timetable_entries.findFirst.mockResolvedValue(null);
    prisma.class_subjects.findFirst.mockResolvedValue({ id: 'assignment-tag' });

    await expect(
      service.getReportResult('job-r101', 'tenant-r101', 'teacher-subject', [
        APP_ROLES.TEACHER,
      ]),
    ).resolves.toMatchObject({ status: 'completed', result: manifest });
  });
});
