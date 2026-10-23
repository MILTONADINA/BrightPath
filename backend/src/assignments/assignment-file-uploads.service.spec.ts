import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AssignmentFileUploadsService } from './assignment-file-uploads.service';
import { PrismaService } from '../prisma/prisma.service';
import { FilesScanService } from '../files/files-scan.service';
import { FileIngestState } from '../files/file-ingest-state';
import { FileBindingType } from '../files/file-binding.helper';

const FILE_ID = 'a1b2c3d4-e5f6-4890-abcd-ef1234567890';
const CANONICAL_PATH = 't1/assignment/2026/0f0e.pdf';

function usableRecord(over: Record<string, unknown> = {}) {
  return {
    id: FILE_ID,
    tenant_id: 't1',
    path: CANONICAL_PATH,
    file_name: 'my report.pdf',
    mime_type: 'application/pdf',
    size_bytes: BigInt(11),
    object_etag: '"etag"',
    ingest_state: FileIngestState.USABLE,
    scan_attempts: 1,
    scan_started_at: null,
    ...over,
  };
}

/**
 * INV-STORAGE-006: assignment/submission evidence is attached by the opaque
 * id of the caller's own USABLE canonical upload. Resource authorization
 * always runs first and a denied caller never reaches the file lookup.
 */
describe('AssignmentFileUploadsService', () => {
  let service: AssignmentFileUploadsService;
  let prisma: any;
  let scan: { reconcileFile: jest.Mock };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      lms_assignments: { findFirst: jest.fn() },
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
      file_records: {
        findFirst: jest.fn().mockResolvedValue(usableRecord()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      assignment_files: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      submission_files: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));
    scan = { reconcileFile: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssignmentFileUploadsService,
        { provide: PrismaService, useValue: prisma },
        { provide: FilesScanService, useValue: scan },
      ],
    }).compile();
    service = module.get(AssignmentFileUploadsService);
  });

  afterEach(() => jest.clearAllMocks());

  function expectNoFileWork() {
    expect(prisma.file_records.findFirst).not.toHaveBeenCalled();
    expect(prisma.file_records.updateMany).not.toHaveBeenCalled();
    expect(prisma.assignment_files.create).not.toHaveBeenCalled();
    expect(prisma.submission_files.create).not.toHaveBeenCalled();
  }

  describe('attachAssignmentFile', () => {
    beforeEach(() => {
      prisma.assignment_files.create.mockImplementation(
        ({ data }: { data: Record<string, unknown> }) => ({
          id: 'f1',
          file_name: data.file_name,
          file_size: data.file_size,
          mime_type: data.mime_type,
        }),
      );
    });

    it('binds the caller-owned usable upload and records its canonical key, returning no path or URL', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });

      const result = await service.attachAssignmentFile(
        'u1',
        't1',
        'a1',
        FILE_ID,
      );

      expect(prisma.file_records.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: FILE_ID,
            tenant_id: 't1',
            uploaded_by: 'u1',
            category: 'assignment',
            deleted_at: null,
          },
        }),
      );
      expect(prisma.file_records.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            entity_type: FileBindingType.ASSIGNMENT,
            entity_id: 'a1',
          },
        }),
      );
      expect(prisma.assignment_files.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 't1',
          assignment_id: 'a1',
          file_name: 'my report.pdf',
          file_path: CANONICAL_PATH,
          file_size: 11,
          mime_type: 'application/pdf',
          uploaded_by: 'u1',
        },
        select: { id: true, file_name: true, file_size: true, mime_type: true },
      });
      expect(result).toEqual({
        id: 'f1',
        fileId: FILE_ID,
        name: 'my report.pdf',
        type: 'application/pdf',
        size: 11,
        ingestState: FileIngestState.USABLE,
      });
      expect(JSON.stringify(result)).not.toContain(CANONICAL_PATH);
    });

    it('replays an attach onto the existing row instead of creating a second', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_files.findFirst.mockResolvedValue({
        id: 'existing',
        file_name: 'my report.pdf',
        file_size: 11,
        mime_type: 'application/pdf',
      });

      const result = await service.attachAssignmentFile(
        'u1',
        't1',
        'a1',
        FILE_ID,
      );

      expect(result.id).toBe('existing');
      expect(prisma.assignment_files.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          assignment_id: 'a1',
          file_path: CANONICAL_PATH,
        },
        select: { id: true, file_name: true, file_size: true, mime_type: true },
      });
      expect(prisma.assignment_files.create).not.toHaveBeenCalled();
    });

    it('rejects a plain teacher attaching to another teacher assignment before any file work', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'assignment-owned-by-b',
        created_by: 'teacher-b',
      });
      await expect(
        service.attachAssignmentFile(
          'teacher-a',
          't1',
          'assignment-owned-by-b',
          FILE_ID,
          ['teacher'],
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expectNoFileWork();
    });

    it('preserves a plain teacher attach to their own assignment', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'assignment-owned-by-a',
        created_by: 'teacher-a',
      });
      const result = await service.attachAssignmentFile(
        'teacher-a',
        't1',
        'assignment-owned-by-a',
        FILE_ID,
        ['teacher'],
      );
      expect(result.fileId).toBe(FILE_ID);
      expect(
        prisma.assignment_files.create.mock.calls[0][0].data.assignment_id,
      ).toBe('assignment-owned-by-a');
    });

    it.each(['admin', 'principal'])(
      'preserves %s attach to a foreign-owned assignment',
      async (role) => {
        prisma.lms_assignments.findFirst.mockResolvedValue({
          id: `assignment-for-${role}`,
          created_by: 'teacher-b',
        });
        await service.attachAssignmentFile(
          `${role}-user`,
          `assignment-for-${role}`,
          FILE_ID,
          [role],
        );
        expect(prisma.assignment_files.create).toHaveBeenCalledTimes(1);
      },
    );

    it('preserves HOD attach inside the department they head', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'assignment-for-hod',
        created_by: 'teacher-b',
        class_id: 'class-science',
        subject_id: 'subject-science',
      });
      await service.attachAssignmentFile(
        'hod-user',
        't1',
        'assignment-for-hod',
        FILE_ID,
        ['hod'],
      );
      expect(prisma.subjects.findFirst).toHaveBeenCalledWith({
        where: { id: 'subject-science', tenant_id: 't1' },
        select: { department_id: true },
      });
      expect(prisma.assignment_files.create).toHaveBeenCalledTimes(1);
    });

    it('uses the JWT tenant passed in and never consults a profile row', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue(null);
      await expect(
        service.attachAssignmentFile('u1', 't-jwt', 'a1', FILE_ID),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(prisma.lms_assignments.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'a1', tenant_id: 't-jwt' },
        }),
      );
      expectNoFileWork();
    });

    it('throws NotFound when the assignment is not in the tenant', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue(null);
      await expect(
        service.attachAssignmentFile('u1', 't1', 'a1', FILE_ID),
      ).rejects.toBeInstanceOf(NotFoundException);
      expectNoFileWork();
    });

    it.each([
      ["someone else's or a missing upload", null, 'FILE.NOT_FOUND'],
      [
        'an upload still awaiting inspection',
        usableRecord({
          ingest_state: FileIngestState.SCAN_PENDING,
          scan_started_at: new Date(),
        }),
        'FILE.NOT_READY',
      ],
      [
        'a rejected upload',
        usableRecord({ ingest_state: FileIngestState.REJECTED }),
        'FILE.REJECTED',
      ],
    ])('never attaches %s', async (_label, record, code) => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.file_records.findFirst.mockResolvedValue(record);
      await expect(
        service.attachAssignmentFile('u1', 't1', 'a1', FILE_ID),
      ).rejects.toMatchObject({ code });
      expect(prisma.file_records.updateMany).not.toHaveBeenCalled();
      expect(prisma.assignment_files.create).not.toHaveBeenCalled();
    });

    it('runs one bounded inspection for a quarantined upload before attaching', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.file_records.findFirst.mockResolvedValue(
        usableRecord({
          ingest_state: FileIngestState.QUARANTINED,
          scan_attempts: 0,
        }),
      );
      scan.reconcileFile.mockResolvedValue(FileIngestState.USABLE);
      await service.attachAssignmentFile('u1', 't1', 'a1', FILE_ID);
      expect(scan.reconcileFile).toHaveBeenCalledTimes(1);
      expect(prisma.assignment_files.create).toHaveBeenCalledTimes(1);
    });

    it('refuses a file already bound to another resource without writing a row', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.file_records.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.attachAssignmentFile('u1', 't1', 'a1', FILE_ID),
      ).rejects.toMatchObject({ code: 'FILE.ALREADY_ATTACHED' });
      expect(prisma.assignment_files.create).not.toHaveBeenCalled();
    });
  });

  describe('attachSubmissionFile', () => {
    beforeEach(() => {
      prisma.submission_files.create.mockImplementation(
        ({ data }: { data: Record<string, unknown> }) => ({
          id: 'sf1',
          file_name: data.file_name,
          file_size: data.file_size,
          mime_type: data.mime_type,
        }),
      );
    });

    it('attaches for a staff caller and binds to the submission', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 's9',
        lms_assignments: {
          created_by: 'another-teacher',
          class_id: 'c1',
          subject_id: 'subject-1',
        },
      });
      prisma.students.findFirst.mockResolvedValue(null);

      const result = await service.attachSubmissionFile(
        'u1',
        't1',
        'sub1',
        FILE_ID,
        ['admin'],
      );

      expect(prisma.file_records.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            entity_type: FileBindingType.ASSIGNMENT_SUBMISSION,
            entity_id: 'sub1',
          },
        }),
      );
      expect(prisma.submission_files.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 't1',
          submission_id: 'sub1',
          file_name: 'my report.pdf',
          file_path: CANONICAL_PATH,
          file_size: 11,
          mime_type: 'application/pdf',
        },
        select: { id: true, file_name: true, file_size: true, mime_type: true },
      });
      expect(result).toMatchObject({ id: 'sf1', fileId: FILE_ID });
    });

    it('allows a student to attach to their own submission', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 's1',
        status: 'submitted',
      });
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      const result = await service.attachSubmissionFile(
        'u1',
        't1',
        'sub1',
        FILE_ID,
      );
      expect(result.id).toBe('sf1');
    });

    it('rejects a student attach after the submission is graded, before any file work', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'student-graded',
        status: 'graded',
      });
      prisma.students.findFirst.mockResolvedValue({ id: 'student-graded' });
      await expect(
        service.attachSubmissionFile(
          'graded-student-user',
          't1',
          'graded-submission',
          FILE_ID,
          ['student'],
        ),
      ).rejects.toThrow(
        'Graded submission attachments can no longer be changed',
      );
      expectNoFileWork();
    });

    it('preserves a student attach after staff returns work for revision', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'student-revising',
        status: 'returned',
      });
      prisma.students.findFirst.mockResolvedValue({ id: 'student-revising' });
      await service.attachSubmissionFile(
        'revising-student-user',
        't1',
        'returned-submission',
        FILE_ID,
        ['student'],
      );
      expect(
        prisma.submission_files.create.mock.calls[0][0].data.submission_id,
      ).toBe('returned-submission');
    });

    it('preserves an authorized teacher attach to a graded submission', async () => {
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
      await service.attachSubmissionFile(
        'owner-teacher',
        't1',
        'graded-submission',
        FILE_ID,
        ['teacher'],
      );
      expect(prisma.submission_files.create).toHaveBeenCalledTimes(1);
    });

    it('blocks a student attaching to another student submission (IDOR) before any file work', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 's2',
      });
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      await expect(
        service.attachSubmissionFile('u1', 't1', 'sub1', FILE_ID),
      ).rejects.toBeInstanceOf(NotFoundException);
      expectNoFileWork();
    });

    it('blocks an unrelated plain teacher before any file work', async () => {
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
      await expect(
        service.attachSubmissionFile('plain-teacher', 't1', 'sub1', FILE_ID, [
          'teacher',
        ]),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expectNoFileWork();
    });

    it('replays a submission attach onto the existing row', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 's1',
        status: 'submitted',
      });
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      prisma.submission_files.findFirst.mockResolvedValue({
        id: 'existing-sf',
        file_name: 'my report.pdf',
        file_size: 11,
        mime_type: 'application/pdf',
      });
      const result = await service.attachSubmissionFile(
        'u1',
        't1',
        'sub1',
        FILE_ID,
      );
      expect(result.id).toBe('existing-sf');
      // The replay lookup is scoped to THIS submission: a row of another
      // submission holding the same key is never returned as this one's.
      expect(prisma.submission_files.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          submission_id: 'sub1',
          file_path: CANONICAL_PATH,
        },
        select: { id: true, file_name: true, file_size: true, mime_type: true },
      });
      expect(prisma.submission_files.create).not.toHaveBeenCalled();
    });

    it('throws NotFound when the submission is not in the tenant', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);
      await expect(
        service.attachSubmissionFile('u1', 't1', 'sub1', FILE_ID),
      ).rejects.toBeInstanceOf(NotFoundException);
      expectNoFileWork();
    });
  });
});
