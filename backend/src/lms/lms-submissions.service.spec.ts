import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { LmsSubmissionsService } from './lms-submissions.service';
import { PrismaService } from '../prisma/prisma.service';

const D = new Date('2026-01-01T00:00:00.000Z');

function submissionRow(over: Record<string, unknown> = {}) {
  return {
    id: 'sub1',
    tenant_id: 't1',
    assignment_id: 'a1',
    student_id: 'stud1',
    submission_text: 'answer',
    file_urls: ['f1', 'f2'],
    submitted_at: D,
    status: 'submitted',
    score: null,
    feedback: null,
    graded_by: null,
    graded_at: null,
    created_at: D,
    updated_at: D,
    ...over,
  };
}

describe('LmsSubmissionsService', () => {
  let service: LmsSubmissionsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      students: { findFirst: jest.fn() },
      lms_assignments: { findFirst: jest.fn() },
      assignment_submissions: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LmsSubmissionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(LmsSubmissionsService);
  });

  afterEach(() => jest.clearAllMocks());

  const dto = { submission_text: 'answer', file_urls: ['f1', 'f2'] };

  it('throws 400 when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.submit('u1', 'a1', dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
  });

  it('throws 404 when the caller has no student record', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(service.submit('u1', 'a1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('throws 404 when the assignment is not in the tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
    prisma.lms_assignments.findFirst.mockResolvedValue(null);
    await expect(service.submit('u1', 'a1', dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
  });

  it('creates a new submission when none exists (tenant/student from JWT)', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
    prisma.lms_assignments.findFirst.mockResolvedValue({ id: 'a1' });
    prisma.assignment_submissions.findFirst.mockResolvedValue(null);
    prisma.assignment_submissions.create.mockResolvedValue(submissionRow());
    const out = await service.submit('u1', 'a1', dto);
    const data = prisma.assignment_submissions.create.mock.calls[0][0].data;
    expect(data.tenant_id).toBe('t1');
    expect(data.student_id).toBe('stud1');
    expect(data.assignment_id).toBe('a1');
    expect(data.status).toBe('submitted');
    expect(data.submitted_at).toBeInstanceOf(Date);
    expect(data.file_urls).toEqual(['f1', 'f2']);
    expect(prisma.assignment_submissions.update).not.toHaveBeenCalled();
    expect(out).toMatchObject({ id: 'sub1', file_urls: ['f1', 'f2'] });
  });

  it('updates the existing row on re-submit instead of duplicating', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
    prisma.lms_assignments.findFirst.mockResolvedValue({ id: 'a1' });
    prisma.assignment_submissions.findFirst.mockResolvedValue({ id: 'sub1' });
    prisma.assignment_submissions.update.mockResolvedValue(submissionRow());
    await service.submit('u1', 'a1', dto);
    expect(prisma.assignment_submissions.update).toHaveBeenCalledWith({
      where: { id: 'sub1' },
      data: expect.objectContaining({ status: 'submitted' }),
    });
    expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
  });

  // Grade-immutability (R43): once a submission is graded it must not be
  // re-submitted — that reverted status to 'submitted' with fresh content while
  // the stale score/graded_by persisted (silent edit-after-grade). 409, no write.
  it('rejects a re-submit once the submission has been graded (409, no overwrite)', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
    prisma.lms_assignments.findFirst.mockResolvedValue({ id: 'a1' });
    prisma.assignment_submissions.findFirst.mockResolvedValue({
      id: 'sub1',
      status: 'graded',
    });
    await expect(service.submit('u1', 'a1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.assignment_submissions.update).not.toHaveBeenCalled();
    expect(prisma.assignment_submissions.create).not.toHaveBeenCalled();
  });

  it('defaults submission_text to null and file_urls to [] when omitted', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
    prisma.lms_assignments.findFirst.mockResolvedValue({ id: 'a1' });
    prisma.assignment_submissions.findFirst.mockResolvedValue(null);
    prisma.assignment_submissions.create.mockResolvedValue(
      submissionRow({ submission_text: null, file_urls: null }),
    );
    await service.submit('u1', 'a1', {});
    const data = prisma.assignment_submissions.create.mock.calls[0][0].data;
    expect(data.submission_text).toBeNull();
    expect(data.file_urls).toEqual([]);
  });
});
