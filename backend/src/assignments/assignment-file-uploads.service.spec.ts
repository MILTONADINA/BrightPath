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
import { safeUploadName } from './assignment-file-upload-guards.helper';
import { LmsAssignmentPublishService } from '../lms/lms-assignment-publish.service';
import { currentCreatorAssignmentVersion } from '../lms/lms-creator-assignment-version.helper';
import { buildFakePrisma } from '../lms/lms-model-fake-prisma.spec-helper';
import { scenario0636 } from '../lms/lms-assignment-model-anchor-scenarios.spec-helper';
import {
  assertLmsFileAttachable,
  assertLmsFileReservation,
  nextLmsFileObjectState,
} from '../lms/lms-assignment-file-reservation.helper';
import { SupabaseService } from '../supabase/supabase.service';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

function makeFile(overrides: Partial<UploadedFileLike> = {}): UploadedFileLike {
  // A real PDF signature (11 bytes): FR-003 sniffs the leading bytes.
  const buffer = overrides.buffer ?? Buffer.from('%PDF-1.4 hw');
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
    prisma = staffedAt(
      {
        profiles: { findUnique: jest.fn() },
        lms_assignments: {
          findFirst: jest.fn(),
          findMany: jest.fn().mockResolvedValue([{ id: 'a1' }]),
        },
        assignment_submissions: { findFirst: jest.fn() },
        students: { findFirst: jest.fn() },
        class_subjects: { findFirst: jest.fn() },
        classes: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ organization_id: 'school-1' }),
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
        assignment_files: {
          create: jest.fn(),
          count: jest.fn().mockResolvedValue(0),
        },
        submission_files: {
          create: jest.fn(),
          count: jest.fn().mockResolvedValue(0),
        },
        $queryRaw: jest.fn().mockResolvedValue([{ id: 'a1' }]),
        $transaction: jest.fn((fn: any) => fn(prisma)),
      },
      'school-1',
      'school-x',
    );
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
        makeFile({ buffer: Buffer.from('%PDF-') }),
      );

      expect(upload.mock.calls[0][2]).toEqual({
        contentType: 'application/pdf',
        upsert: false,
      });
      expect(result.type).toBe('application/pdf');
      expect(result.size).toBe(5);
    });

    it('refuses a script-capable file before storage (stored-XSS guard, FR-003)', async () => {
      // `uploads` is a public bucket; a text/html (or svg) object would execute
      // inline on the storage origin. FR-003 refuses it before any object exists.
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      await expect(
        service.uploadAssignmentFile(
          'u1',
          'a1',
          makeFile({
            mimetype: 'text/html',
            originalname: 'evil.html',
            buffer: Buffer.from('<script>x</script>'),
          }),
        ),
      ).rejects.toMatchObject({ code: 'FILE.TYPE_NOT_ALLOWED' });
      expect(upload).not.toHaveBeenCalled();
      expect(prisma.assignment_files.create).not.toHaveBeenCalled();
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

    it('sanitises an all-illegal filename to "file" and refuses an extensionless upload', async () => {
      expect(safeUploadName('***')).toBe('file');
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      await expect(
        service.uploadAssignmentFile(
          'u1',
          'a1',
          makeFile({ originalname: '***', mimetype: 'text/plain' }),
        ),
      ).rejects.toMatchObject({ code: 'FILE.TYPE_NOT_ALLOWED' });
      expect(upload).not.toHaveBeenCalled();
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
    staffedAt(prisma, 'school-1', 'school-x');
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
    staffedAt(prisma, 'school-1', 'school-x');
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

  it('BP-BLUEPRINT-0636-AC-001: Submit a prohibited file type under an otherwise valid format', async () => {
    // Given an assignment allows the file format and a staff creator with a current
    // assignment version, and file purposes are enabled in a TEST profile only.
    const enabled = { filePurposesEnabled: true };
    const { prisma: fake, tables } = buildFakePrisma();
    staffedAt(fake, 'school-1', 'school-x');
    tables.profiles.rows.push({ id: 'u-teacher', tenant_id: 'tenant-1' });
    tables.user_roles.rows.push({
      user_id: 'u-teacher',
      tenant_id: 'tenant-1',
      role: 'admin',
      organization_id: null,
    });
    const draft = (id: string): Record<string, unknown> => ({
      id,
      tenant_id: 'tenant-1',
      organization_id: 'school-x',
      anchor_kind: 'class_subject',
      class_id: 'cl1',
      subject_id: 's1',
      course_offering_id: null,
      course_id: null,
      lifecycle_state: 'draft',
      policy_version: null,
      assignment_version: 1,
      created_by: 'u-teacher',
      submission_format: null,
      title: 'Essay',
      description: 'd',
      instructions: null,
      max_score: null,
      due_date: null,
      allow_late_submission: false,
      late_penalty_percent: null,
      is_published: false,
      created_at: new Date('2026-11-01T00:00:00Z'),
      updated_at: new Date('2026-11-01T00:00:00Z'),
    });
    const filePolicy = {
      allowed_categories: ['pdf'],
      max_files: 1,
      max_bytes: 1024 * 1024,
      accessibility_text_required: false,
      transfer_mode: 'reserved_upload',
    };
    const body = (n: number) =>
      ({
        intent_id: `00000000-0000-4000-9636-${String(n).padStart(12, '0')}`,
        base_version: 1,
        max_score: '100',
        score_unit: 'points',
        score_precision: 2,
        due_local: '2026-11-20T14:00',
        submission_format: 'file_upload',
        file_policy: filePolicy,
        attempts_allowed: 1,
        accommodation_rule_ref: 'a0000000-0000-4000-8000-0000000acc01',
        extension_rule_ref: 'ext-v1',
        lateness_rule_ref: 'none',
        correction_rule_ref: 'corr-v1',
        appeal_rule_ref: 'appeal-v1',
      }) as never;
    const admin = [{ role: 'admin', organization_id: null }];
    const current = draft('asg-file');
    current.creator_assignment_version = await currentCreatorAssignmentVersion(
      fake as never,
      'tenant-1',
      current as never,
    );
    tables.lms_assignments.rows.push(current);
    const publish = new LmsAssignmentPublishService(fake as never, enabled);
    const published = await publish.publish(
      'u-teacher',
      'asg-file',
      body(1),
      admin,
    );
    expect(published.policy).toMatchObject({
      submission_format: 'file_upload',
      file_policy: filePolicy,
    });

    // When a learner reserves an executable renamed to .pdf, or a file above the byte limit.
    const prisma: any = {
      profiles: { findUnique: jest.fn() },
      submission_files: { create: jest.fn(), count: jest.fn() },
      assignment_files: { create: jest.fn(), count: jest.fn() },
    };
    staffedAt(prisma, 'school-1', 'school-x');
    const upload = jest.fn();
    const supabase = {
      getClient: () => ({
        storage: {
          from: () => ({ upload, getPublicUrl: jest.fn(), remove: jest.fn() }),
        },
      }),
    };
    const service = new AssignmentFileUploadsService(
      prisma,
      supabase as never,
      enabled,
    );
    const mz = Buffer.concat([
      Buffer.from([0x4d, 0x5a, 0x90, 0x00]),
      Buffer.alloc(60),
    ]);
    const renamedExe = {
      originalname: 'homework.pdf',
      mimetype: 'application/pdf',
      buffer: mz,
      size: mz.length,
    };
    const pdf = Buffer.from('%PDF-1.7 essay');
    const oversized = { ...renamedExe, buffer: pdf, size: 60 * 1024 * 1024 };

    // Then reservation, scan and category policy refuse it and the uploader role grants
    // no exception: admin, teacher and student alike, before any domain read or object.
    for (const role of ['admin', 'teacher', 'student']) {
      await expect(
        service.uploadSubmissionFile('u-student', 'sub-1', renamedExe, [role]),
      ).rejects.toMatchObject({ code: 'FILE.TYPE_NOT_ALLOWED' });
      await expect(
        service.uploadAssignmentFile('u-teacher', 'asg-file', renamedExe, [
          role,
        ]),
      ).rejects.toMatchObject({ code: 'FILE.TYPE_NOT_ALLOWED' });
      await expect(
        service.uploadSubmissionFile('u-student', 'sub-1', oversized, [role]),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
    expect(prisma.submission_files.create).not.toHaveBeenCalled();
    expect(prisma.assignment_files.create).not.toHaveBeenCalled();
    // The bound policy's own byte limit (1 MB) refuses at reservation, and its category
    // list refuses an otherwise-valid png; an uploader title changes nothing.
    const reserve = (over: Record<string, unknown>) =>
      Promise.resolve().then(() =>
        assertLmsFileReservation(enabled, filePolicy, {
          declared_name: 'homework.pdf',
          declared_mime: 'application/pdf',
          byte_size: 2048,
          leading_bytes: Uint8Array.from(pdf),
          accepted_count: 0,
          transfer_mode: 'reserved_upload',
          uploader: { role: 'admin', title: 'Principal' },
          ...over,
        }),
      );
    await expect(reserve({ byte_size: 1024 * 1024 + 1 })).rejects.toMatchObject(
      {
        code: 'FILE.SIZE_EXCEEDED',
      },
    );
    await expect(
      reserve({ leading_bytes: Uint8Array.from(mz) }),
    ).rejects.toMatchObject({ code: 'FILE.TYPE_NOT_ALLOWED' });
    await expect(
      reserve({
        declared_name: 'photo.png',
        declared_mime: 'image/png',
        leading_bytes: Uint8Array.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
        ]),
      }),
    ).rejects.toMatchObject({ code: 'FILE.TYPE_NOT_ALLOWED' });
    // A scan failure is terminal: the object never becomes attachable.
    const scanned = nextLmsFileObjectState('transferred', 'scan_failed');
    expect(() => assertLmsFileAttachable(scanned)).toThrow(
      expect.objectContaining({ code: 'LMS.ASSIGNMENT.FILE_NOT_USABLE' }),
    );

    // And a creator whose staff assignment went stale cannot publish the assignment.
    const stale = draft('asg-stale');
    stale.creator_assignment_version = await currentCreatorAssignmentVersion(
      fake as never,
      'tenant-1',
      stale as never,
    );
    tables.lms_assignments.rows.push(stale);
    tables.user_roles.rows.length = 0; // the creator's role rows were revoked
    const error = await publish
      .publish('u-teacher', 'asg-stale', body(2), admin)
      .catch((e) => e);
    expect(error).toMatchObject({ code: 'ASSIGNMENT_CREATOR_STALE' });
    expect(
      tables.lms_assignments.rows.find((r) => r.id === 'asg-stale')
        ?.lifecycle_state,
    ).toBe('draft');
    // Continued scenarios: a wrong payload type per enabled format is refused at
    // publication, and with the shipped profile no file route answers at all.
    await scenario0636();
  });
});
