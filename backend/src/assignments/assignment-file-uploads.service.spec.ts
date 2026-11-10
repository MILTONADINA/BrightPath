import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { LMS_ASSIGNMENT_FILE_PROFILE } from '../lms/lms-assignment-file-profile';
import {
  AssignmentFileUploadsService,
  UploadedFileLike,
} from './assignment-file-uploads.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';

function makeFile(overrides: Partial<UploadedFileLike> = {}): UploadedFileLike {
  const buffer = overrides.buffer ?? Buffer.from('hello world');
  return {
    originalname: 'my report!.pdf',
    mimetype: 'application/pdf',
    buffer,
    size: buffer.length,
    ...overrides,
  };
}

describe('AssignmentFileUploadsService', () => {
  let service: AssignmentFileUploadsService;
  let prisma: any;
  let upload: jest.Mock;
  let getPublicUrl: jest.Mock;
  let remove: jest.Mock;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      lms_assignments: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([{ id: 'a1' }]),
      },
      assignment_submissions: { findFirst: jest.fn() },
      students: { findFirst: jest.fn() },
      class_subjects: { findFirst: jest.fn() },
      classes: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-1' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            [
              'admin',
              'teacher',
              'class_teacher',
              'principal',
              'hod',
              'hod_tvet',
            ].map((role) => ({ role, organization_id: null })),
          ),
      },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
      hod_assignments: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'headship-1',
            department_id: 'dept-science',
            created_at: new Date('2026-01-01T00:00:00Z'),
          },
        ]),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      departments: { findMany: jest.fn().mockResolvedValue([]) },
      trade_departments: { findMany: jest.fn().mockResolvedValue([]) },
      subjects: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ department_id: 'dept-science' }),
      },
      assignment_files: { create: jest.fn() },
      submission_files: { create: jest.fn() },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'a1' }]),
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };
    upload = jest.fn().mockResolvedValue({ error: null });
    getPublicUrl = jest
      .fn()
      .mockReturnValue({ data: { publicUrl: 'http://cdn/obj' } });
    remove = jest.fn().mockResolvedValue({ error: null });
    const supabase = {
      getClient: () => ({
        storage: { from: () => ({ upload, getPublicUrl, remove }) },
      }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssignmentFileUploadsService,
        { provide: PrismaService, useValue: prisma },
        { provide: SupabaseService, useValue: supabase },
        // File purposes are enabled in a TEST profile only (FR-003, OWNER-FILE-001).
        {
          provide: LMS_ASSIGNMENT_FILE_PROFILE,
          useValue: { filePurposesEnabled: true },
        },
      ],
    }).compile();
    service = module.get(AssignmentFileUploadsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('uploadAssignmentFile', () => {
    it('stores the file under a tenant-scoped path and returns the DTO', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_files.create.mockResolvedValue({
        id: 'f1',
        file_name: 'my_report_.pdf',
        file_size: 11,
        mime_type: 'application/pdf',
      });

      const result = await service.uploadAssignmentFile('u1', 'a1', makeFile());

      expect(prisma.lms_assignments.findFirst).toHaveBeenCalledWith({
        where: { id: 'a1', tenant_id: 't1' },
        select: {
          id: true,
          created_by: true,
          class_id: true,
          subject_id: true,
        },
      });
      const path = upload.mock.calls[0][0] as string;
      expect(path.startsWith('t1/assignments/a1/')).toBe(true);
      expect(path.endsWith('-my_report_.pdf')).toBe(true);
      expect(prisma.assignment_files.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 't1',
          assignment_id: 'a1',
          file_name: 'my_report_.pdf',
          file_size: 11,
          mime_type: 'application/pdf',
          uploaded_by: 'u1',
        }),
        select: { id: true, file_name: true, file_size: true, mime_type: true },
      });
      expect(result).toEqual({
        id: 'f1',
        name: 'my_report_.pdf',
        url: 'http://cdn/obj',
        type: 'application/pdf',
        size: 11,
      });
    });

    it('rejects a plain teacher attaching content to another teacher assignment', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'assignment-owned-by-b',
        created_by: 'teacher-b',
      });
      prisma.assignment_files.create.mockResolvedValue({
        id: 'attacker-file',
        file_name: 'my_report_.pdf',
        file_size: 11,
        mime_type: 'application/pdf',
      });

      await expect(
        service.uploadAssignmentFile(
          'teacher-a',
          'assignment-owned-by-b',
          makeFile(),
          ['teacher'],
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(upload).toHaveBeenCalledTimes(0);
      expect(prisma.assignment_files.create).toHaveBeenCalledTimes(0);
    });

    it('preserves a plain teacher upload to their own assignment', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'assignment-owned-by-a',
        created_by: 'teacher-a',
      });
      prisma.assignment_files.create.mockResolvedValue({
        id: 'owner-file',
        file_name: 'my_report_.pdf',
        file_size: 11,
        mime_type: 'application/pdf',
      });

      const result = await service.uploadAssignmentFile(
        'teacher-a',
        'assignment-owned-by-a',
        makeFile(),
        ['teacher'],
      );

      expect(result).toEqual({
        id: 'owner-file',
        name: 'my_report_.pdf',
        url: 'http://cdn/obj',
        type: 'application/pdf',
        size: 11,
      });
      expect(prisma.assignment_files.create).toHaveBeenCalledTimes(1);
      expect(
        prisma.assignment_files.create.mock.calls[0][0].data.assignment_id,
      ).toBe('assignment-owned-by-a');
    });

    it.each(['admin', 'principal'])(
      'preserves %s upload to a foreign-owned assignment',
      async (role) => {
        prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
        prisma.lms_assignments.findFirst.mockResolvedValue({
          id: `assignment-for-${role}`,
          created_by: 'teacher-b',
        });
        prisma.assignment_files.create.mockResolvedValue({
          id: `${role}-file`,
          file_name: 'my_report_.pdf',
          file_size: 11,
          mime_type: 'application/pdf',
        });

        const result = await service.uploadAssignmentFile(
          `${role}-user`,
          `assignment-for-${role}`,
          makeFile(),
          [role],
        );

        expect(result.id).toBe(`${role}-file`);
        expect(prisma.assignment_files.create).toHaveBeenCalledTimes(1);
        expect(
          prisma.assignment_files.create.mock.calls[0][0].data.assignment_id,
        ).toBe(`assignment-for-${role}`);
      },
    );

    it('preserves HOD upload inside the department they head', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'assignment-for-hod',
        created_by: 'teacher-b',
        class_id: 'class-science',
        subject_id: 'subject-science',
      });
      prisma.assignment_files.create.mockResolvedValue({
        id: 'hod-file',
        file_name: 'my_report_.pdf',
        file_size: 11,
        mime_type: 'application/pdf',
      });

      const result = await service.uploadAssignmentFile(
        'hod-user',
        'assignment-for-hod',
        makeFile(),
        ['hod'],
      );

      expect(result.id).toBe('hod-file');
      expect(prisma.subjects.findFirst).toHaveBeenCalledWith({
        where: { id: 'subject-science', tenant_id: 't1' },
        select: { department_id: true },
      });
    });

    it('falls back to the request mime/size when the row lacks them', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_files.create.mockResolvedValue({
        id: 'f1',
        file_name: 'f.bin',
        file_size: null,
        mime_type: null,
      });

      const result = await service.uploadAssignmentFile(
        'u1',
        'a1',
        makeFile({ mimetype: '', buffer: Buffer.from('abc') }),
      );

      expect(upload.mock.calls[0][2]).toEqual({
        contentType: 'application/octet-stream',
        upsert: false,
      });
      expect(result.type).toBe('application/octet-stream');
      expect(result.size).toBe(3);
    });

    it('sanitises a script-capable stored Content-Type (stored-XSS guard)', async () => {
      // `uploads` is a public bucket; a text/html (or svg) object would execute
      // inline on the storage origin. It must be stored + recorded as a
      // non-rendering octet-stream.
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_files.create.mockResolvedValue({
        id: 'f1',
        file_name: 'evil.html',
        file_size: 5,
        mime_type: 'application/octet-stream',
      });
      await service.uploadAssignmentFile(
        'u1',
        'a1',
        makeFile({ mimetype: 'text/html', originalname: 'evil.html' }),
      );
      expect(upload.mock.calls[0][2].contentType).toBe(
        'application/octet-stream',
      );
      // the persisted mime_type is the sanitised type, not the raw text/html
      expect(
        prisma.assignment_files.create.mock.calls[0][0].data.mime_type,
      ).toBe('application/octet-stream');
    });

    it('throws BadRequest when no file is provided', async () => {
      await expect(
        service.uploadAssignmentFile('u1', 'a1', undefined),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('throws BadRequest when the file exceeds the size limit', async () => {
      const big = { ...makeFile(), size: 60 * 1024 * 1024 };
      await expect(
        service.uploadAssignmentFile('u1', 'a1', big),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('throws BadRequest when the user has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(
        service.uploadAssignmentFile('u1', 'a1', makeFile()),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('throws NotFound when the assignment is not in the tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue(null);
      await expect(
        service.uploadAssignmentFile('u1', 'a1', makeFile()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(upload).not.toHaveBeenCalled();
    });

    it('throws InternalServerError when storage upload fails', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      upload.mockResolvedValue({ error: { message: 'boom' } });
      await expect(
        service.uploadAssignmentFile('u1', 'a1', makeFile()),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
      expect(prisma.assignment_files.create).not.toHaveBeenCalled();
    });

    it('removes the just-uploaded blob when the file insert fails (no orphan)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_files.create.mockRejectedValue(new Error('db down'));
      await expect(
        service.uploadAssignmentFile('u1', 'a1', makeFile()),
      ).rejects.toThrow('db down');
      const uploadedPath = upload.mock.calls[0][0] as string;
      expect(remove).toHaveBeenCalledWith([uploadedPath]);
    });

    // INV-CONC-001: a file insert must hold the parent assignment FOR UPDATE so
    // a concurrent hard-delete cannot purge between the check and the insert.
    it('takes a FOR UPDATE lock on the parent assignment before the file insert', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_files.create.mockResolvedValue({
        id: 'f1',
        file_name: 'my_report_.pdf',
        file_size: 11,
        mime_type: 'application/pdf',
      });

      await service.uploadAssignmentFile('u1', 'a1', makeFile());

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(prisma.$queryRaw.mock.calls[0][0].sql).toMatch(/FOR UPDATE/);
      expect(prisma.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.assignment_files.create.mock.invocationCallOrder[0],
      );
    });

    it('404s and removes the stored blob when the parent vanished before the insert', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.$queryRaw.mockResolvedValueOnce([]);

      await expect(
        service.uploadAssignmentFile('u1', 'a1', makeFile()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.assignment_files.create).not.toHaveBeenCalled();
      const uploadedPath = upload.mock.calls[0][0] as string;
      expect(remove).toHaveBeenCalledWith([uploadedPath]);
    });

    it('sanitises an all-illegal filename to "file"', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_files.create.mockResolvedValue({
        id: 'f1',
        file_name: 'file',
        file_size: 1,
        mime_type: 'text/plain',
      });
      await service.uploadAssignmentFile(
        'u1',
        'a1',
        makeFile({ originalname: '***', mimetype: 'text/plain' }),
      );
      expect(prisma.assignment_files.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ file_name: 'file' }),
        }),
      );
    });
  });

  describe('uploadSubmissionFile', () => {
    it('attaches a file for a staff caller (no student row)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 's9',
        lms_assignments: {
          created_by: 'another-teacher',
          class_id: 'c1',
          subject_id: 'subject-1',
        },
      });
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.submission_files.create.mockResolvedValue({
        id: 'sf1',
        file_name: 'my_report_.pdf',
        file_size: 11,
        mime_type: 'application/pdf',
      });

      const result = await service.uploadSubmissionFile(
        'u1',
        'sub1',
        makeFile(),
        ['admin'],
      );

      const path = upload.mock.calls[0][0] as string;
      expect(path.startsWith('t1/submissions/sub1/')).toBe(true);
      expect(prisma.submission_files.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 't1',
          submission_id: 'sub1',
          file_name: 'my_report_.pdf',
        }),
        select: { id: true, file_name: true, file_size: true, mime_type: true },
      });
      expect(result.id).toBe('sf1');
    });

    it('allows a student to attach to their own submission', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        assignment_id: 'a1',
        student_id: 's1',
        status: 'submitted',
      });
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      prisma.submission_files.create.mockResolvedValue({
        id: 'sf1',
        file_name: 'f.pdf',
        file_size: 11,
        mime_type: 'application/pdf',
      });
      const result = await service.uploadSubmissionFile(
        'u1',
        'sub1',
        makeFile(),
      );
      expect(result.id).toBe('sf1');
    });

    it('rejects a student attaching to a submission once they are no longer enrolled in its class', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        assignment_id: 'a1',
        student_id: 's1',
        status: 'submitted',
      });
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      prisma.lms_assignments.findMany.mockResolvedValue([]);
      prisma.submission_files.create.mockResolvedValue({
        id: 'sf-late',
        file_name: 'late.pdf',
        file_size: 11,
        mime_type: 'application/pdf',
      });

      await expect(
        service.uploadSubmissionFile('u1', 'sub1', makeFile(), ['student']),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(upload).toHaveBeenCalledTimes(0);
      expect(prisma.submission_files.create).toHaveBeenCalledTimes(0);
    });

    it('rejects a student upload after the submission is graded', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'student-graded',
        status: 'graded',
      });
      prisma.students.findFirst.mockResolvedValue({ id: 'student-graded' });
      prisma.submission_files.create.mockResolvedValue({
        id: 'replacement-evidence',
        file_name: 'replacement.pdf',
        file_size: 11,
        mime_type: 'application/pdf',
      });

      await expect(
        service.uploadSubmissionFile(
          'graded-student-user',
          'graded-submission',
          makeFile(),
          ['student'],
        ),
      ).rejects.toThrow(
        'Graded submission attachments can no longer be changed',
      );

      expect(upload).toHaveBeenCalledTimes(0);
      expect(prisma.submission_files.create).toHaveBeenCalledTimes(0);
    });

    it('preserves a student upload after staff returns work for revision', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        assignment_id: 'a1',
        student_id: 'student-revising',
        status: 'returned',
      });
      prisma.students.findFirst.mockResolvedValue({ id: 'student-revising' });
      prisma.submission_files.create.mockResolvedValue({
        id: 'revision-evidence',
        file_name: 'my_report_.pdf',
        file_size: 11,
        mime_type: 'application/pdf',
      });

      const result = await service.uploadSubmissionFile(
        'revising-student-user',
        'returned-submission',
        makeFile(),
        ['student'],
      );

      expect(result.id).toBe('revision-evidence');
      expect(upload).toHaveBeenCalledTimes(1);
      expect(prisma.submission_files.create).toHaveBeenCalledTimes(1);
      expect(
        prisma.submission_files.create.mock.calls[0][0].data.submission_id,
      ).toBe('returned-submission');
    });

    it('preserves an authorized teacher upload to a graded submission', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'student-graded',
        status: 'graded',
        lms_assignments: {
          created_by: 'owner-teacher',
          class_id: 'class-1',
          subject_id: 'subject-1',
        },
      });
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.submission_files.create.mockResolvedValue({
        id: 'staff-feedback-evidence',
        file_name: 'my_report_.pdf',
        file_size: 11,
        mime_type: 'application/pdf',
      });

      const result = await service.uploadSubmissionFile(
        'owner-teacher',
        'graded-submission',
        makeFile(),
        ['teacher'],
      );

      expect(result.id).toBe('staff-feedback-evidence');
      expect(upload).toHaveBeenCalledTimes(1);
      expect(prisma.submission_files.create).toHaveBeenCalledTimes(1);
    });

    it('blocks a student attaching to another student submission (IDOR)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 's2',
      });
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      await expect(
        service.uploadSubmissionFile('u1', 'sub1', makeFile()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(upload).not.toHaveBeenCalled();
      expect(prisma.submission_files.create).not.toHaveBeenCalled();
    });

    it('blocks an unrelated plain teacher before uploading a submission file', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 's9',
        lms_assignments: {
          created_by: 'another-teacher',
          class_id: 'c1',
          subject_id: 'subject-1',
        },
      });
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.class_subjects.findFirst.mockResolvedValue(null);
      prisma.submission_files.create.mockResolvedValue({
        id: 'sf1',
        file_name: 'my_report_.pdf',
        file_size: 11,
        mime_type: 'application/pdf',
      });

      await expect(
        service.uploadSubmissionFile('plain-teacher', 'sub1', makeFile(), [
          'teacher',
        ]),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(upload).not.toHaveBeenCalled();
      expect(prisma.submission_files.create).not.toHaveBeenCalled();
    });

    it('removes the just-uploaded blob when the file insert fails (no orphan)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 's9',
        lms_assignments: {
          created_by: 'another-teacher',
          class_id: 'c1',
          subject_id: 'subject-1',
        },
      });
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.submission_files.create.mockRejectedValue(new Error('db down'));
      await expect(
        service.uploadSubmissionFile('u1', 'sub1', makeFile(), ['admin']),
      ).rejects.toThrow('db down');
      const uploadedPath = upload.mock.calls[0][0] as string;
      expect(remove).toHaveBeenCalledWith([uploadedPath]);
    });

    it('throws NotFound when the submission is not in the tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);
      await expect(
        service.uploadSubmissionFile('u1', 'sub1', makeFile()),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws BadRequest when no file is provided', async () => {
      await expect(
        service.uploadSubmissionFile('u1', 'sub1', undefined),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});

describe('BPB-LMS-ASSIGNMENT-MODEL D3 server primitives', () => {
  const file = {
    originalname: 'work.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 work'),
    size: 13,
  };

  it('US-65.3 / FR-003: with the shipped (disabled) file profile every upload is denied before any domain read and no object or row exists', async () => {
    const prisma: any = {
      profiles: { findUnique: jest.fn() },
      lms_assignments: { findFirst: jest.fn() },
      assignment_files: { create: jest.fn() },
      submission_files: { create: jest.fn() },
      $transaction: jest.fn(),
    };
    const upload = jest.fn();
    const supabase = {
      getClient: () => ({
        storage: {
          from: () => ({ upload, getPublicUrl: jest.fn(), remove: jest.fn() }),
        },
      }),
    };
    const service = new AssignmentFileUploadsService(prisma, supabase as never);
    for (const run of [
      () => service.uploadAssignmentFile('u1', 'a1', file, ['admin']),
      () => service.uploadSubmissionFile('u1', 's1', file, ['student']),
    ]) {
      const error = await run().catch((e) => e);
      expect(error).toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
      expect(error.getStatus()).toBe(404);
    }
    // The denial also applies to a malformed request: it never reaches validation or storage.
    await expect(
      service.uploadAssignmentFile('u1', 'a1', undefined),
    ).rejects.toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
    });
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(prisma.lms_assignments.findFirst).not.toHaveBeenCalled();
    expect(prisma.assignment_files.create).not.toHaveBeenCalled();
    expect(prisma.submission_files.create).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });

  it('US-65.3: an uploader role (admin, teacher, student) grants no exception to the disabled profile', async () => {
    const prisma: any = { profiles: { findUnique: jest.fn() } };
    const service = new AssignmentFileUploadsService(prisma, {} as never);
    for (const role of ['admin', 'principal', 'teacher', 'student']) {
      await expect(
        service.uploadSubmissionFile(
          'u1',
          's1',
          { ...file, originalname: 'report.docx' },
          [role],
        ),
      ).rejects.toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
    }
  });
});
