import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AssignmentFilesService } from './assignment-files.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';

/** Tenant-prefixed keys, exactly as assignment-file-uploads.service writes them. */
const ASSIGNMENT_OBJECT = 't1/assignments/a1/uuid-notes.pdf';
const SUBMISSION_OBJECT = 't1/submissions/sub1/uuid-answer.pdf';

describe('AssignmentFilesService', () => {
  let service: AssignmentFilesService;
  let prisma: any;
  let remove: jest.Mock;
  let storageFrom: jest.Mock;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      assignment_files: { findFirst: jest.fn(), deleteMany: jest.fn() },
      submission_files: { findFirst: jest.fn(), deleteMany: jest.fn() },
      students: { findFirst: jest.fn() },
      assignment_submissions: { findFirst: jest.fn() },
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
      assignment_reminders: { findFirst: jest.fn(), updateMany: jest.fn() },
      lms_assignments: { findFirst: jest.fn() },
      // INV-STORAGE-006: by default no canonical record claims the key, so
      // the legacy-shape objects below take the fail-closed purge branch.
      file_records: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    prisma.$transaction = jest.fn(
      (fn: (tx: unknown) => unknown, _opts?: unknown) => fn(prisma),
    );
    remove = jest.fn().mockResolvedValue({ error: null });
    storageFrom = jest.fn().mockReturnValue({ remove });
    const supabase = {
      getClient: jest.fn().mockReturnValue({ storage: { from: storageFrom } }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssignmentFilesService,
        { provide: PrismaService, useValue: prisma },
        { provide: SupabaseService, useValue: supabase },
      ],
    }).compile();
    service = module.get(AssignmentFilesService);
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
  });

  afterEach(() => jest.clearAllMocks());

  describe('removeAssignmentFile (hard delete)', () => {
    it('deletes an assignment file the caller owns (parent assignment creator)', async () => {
      prisma.assignment_files.findFirst.mockResolvedValue({
        id: 'f1',
        assignment_id: 'a1',
        file_path: ASSIGNMENT_OBJECT,
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({ created_by: 'u1' });
      prisma.assignment_files.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.removeAssignmentFile('f1', 'u1');

      expect(prisma.assignment_files.findFirst).toHaveBeenCalledWith({
        where: { id: 'f1', tenant_id: 't1' },
        select: { id: true, assignment_id: true, file_path: true },
      });
      expect(prisma.lms_assignments.findFirst).toHaveBeenCalledWith({
        where: { id: 'a1', tenant_id: 't1' },
        select: { created_by: true, class_id: true, subject_id: true },
      });
      expect(prisma.assignment_files.deleteMany).toHaveBeenCalledWith({
        where: { id: 'f1', tenant_id: 't1' },
      });
      expect(result).toEqual({ id: 'f1', deleted: true });
    });

    it('rejects a non-owner plain teacher (ForbiddenException, no delete)', async () => {
      // object-level IDOR: the file is in-tenant but the parent assignment was
      // created by ANOTHER teacher; a plain teacher must not destroy it.
      prisma.assignment_files.findFirst.mockResolvedValue({
        id: 'f1',
        assignment_id: 'a1',
        file_path: ASSIGNMENT_OBJECT,
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        created_by: 'owner-teacher',
      });

      await expect(
        service.removeAssignmentFile('f1', 'u1', ['teacher']),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.assignment_files.deleteMany).not.toHaveBeenCalled();
    });

    it('lets a privileged role (admin) delete a foreign-owned file', async () => {
      prisma.assignment_files.findFirst.mockResolvedValue({
        id: 'f1',
        assignment_id: 'a1',
        file_path: ASSIGNMENT_OBJECT,
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        created_by: 'owner-teacher',
      });
      prisma.assignment_files.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.removeAssignmentFile('f1', 'u1', ['admin']);

      expect(prisma.assignment_files.deleteMany).toHaveBeenCalledWith({
        where: { id: 'f1', tenant_id: 't1' },
      });
      expect(result).toEqual({ id: 'f1', deleted: true });
    });

    it('throws 404 when not in caller tenant', async () => {
      prisma.assignment_files.findFirst.mockResolvedValue(null);
      await expect(
        service.removeAssignmentFile('f1', 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.lms_assignments.findFirst).not.toHaveBeenCalled();
      expect(prisma.assignment_files.deleteMany).not.toHaveBeenCalled();
    });

    it('throws 404 when the parent assignment is missing', async () => {
      prisma.assignment_files.findFirst.mockResolvedValue({
        id: 'f1',
        assignment_id: 'a1',
        file_path: ASSIGNMENT_OBJECT,
      });
      prisma.lms_assignments.findFirst.mockResolvedValue(null);
      await expect(
        service.removeAssignmentFile('f1', 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.assignment_files.deleteMany).not.toHaveBeenCalled();
    });

    it('rejects a caller with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.removeAssignmentFile('f1', 'u1'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    // ====================================================================
    // F0619 — "Deleting an attachment leaves its public storage object
    // accessible". The upload path hands out a getPublicUrl link from the
    // shared `uploads` bucket, so dropping only the Prisma row left the bytes
    // serving forever at an already-distributed URL.
    // ====================================================================

    it('F0619-regression: destroys the stored object BEFORE deleting the assignment attachment row', async () => {
      prisma.assignment_files.findFirst.mockResolvedValue({
        id: 'f1',
        assignment_id: 'a1',
        file_path: ASSIGNMENT_OBJECT,
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({ created_by: 'u1' });
      prisma.assignment_files.deleteMany.mockResolvedValue({ count: 1 });

      await service.removeAssignmentFile('f1', 'u1');

      expect(storageFrom).toHaveBeenCalledWith('uploads');
      expect(remove).toHaveBeenCalledWith([ASSIGNMENT_OBJECT]);
      // Ordering matters: row-then-bytes orphans a public object with no
      // pointer left to find it.
      expect(remove.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.assignment_files.deleteMany.mock.invocationCallOrder[0],
      );
    });

    it('F0619-regression: keeps the attachment row when storage removal fails (retryable, never "forget forever")', async () => {
      // supabase-js RESOLVES with { error } and never throws.
      remove.mockResolvedValue({ error: { message: 'bucket unavailable' } });
      prisma.assignment_files.findFirst.mockResolvedValue({
        id: 'f1',
        assignment_id: 'a1',
        file_path: ASSIGNMENT_OBJECT,
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({ created_by: 'u1' });

      await expect(
        service.removeAssignmentFile('f1', 'u1'),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
      expect(remove).toHaveBeenCalledWith([ASSIGNMENT_OBJECT]);
      expect(prisma.assignment_files.deleteMany).not.toHaveBeenCalled();
    });

    it('F0619/INV-STORAGE-006: never purges a stored key outside the caller tenant', async () => {
      // remove() takes a DB-sourced path; a foreign key must never become a
      // cross-tenant destruction primitive. The legacy writer never produced
      // such a key, so its bytes are not this attachment's: they are KEPT and
      // logged, while the authorized business row is still removed.
      prisma.assignment_files.findFirst.mockResolvedValue({
        id: 'f1',
        assignment_id: 'a1',
        file_path: 'other-tenant/assignments/a1/victim.pdf',
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({ created_by: 'u1' });
      const warn = jest.spyOn(Logger.prototype, 'warn');

      await service.removeAssignmentFile('f1', 'u1');

      expect(remove).not.toHaveBeenCalled();
      expect(prisma.assignment_files.deleteMany).toHaveBeenCalledWith({
        where: { id: 'f1', tenant_id: 't1' },
      });
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('ATTACHMENT_BYTES_KEPT'),
      );
    });

    it('INV-STORAGE-006: retires the bound canonical record with the row and never purges its bytes directly', async () => {
      const canonical = 't1/assignment/2026/0f0e.pdf';
      prisma.assignment_files.findFirst.mockResolvedValue({
        id: 'f1',
        assignment_id: 'a1',
        file_path: canonical,
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({ created_by: 'u1' });
      prisma.file_records.updateMany.mockResolvedValue({ count: 1 });

      await service.removeAssignmentFile('f1', 'u1');

      expect(prisma.file_records.updateMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          path: canonical,
          deleted_at: null,
          OR: [{ entity_type: 'assignment', entity_id: 'a1' }],
        },
        data: { deleted_at: expect.any(Date) },
      });
      expect(remove).not.toHaveBeenCalled();
      expect(prisma.assignment_files.deleteMany).toHaveBeenCalledWith({
        where: { id: 'f1', tenant_id: 't1' },
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('INV-STORAGE-006: keeps bytes owned by another canonical record (no purge from a foreign row)', async () => {
      prisma.assignment_files.findFirst.mockResolvedValue({
        id: 'f1',
        assignment_id: 'a1',
        file_path: 't1/assignments/a1/uuid-shape-but-owned.pdf',
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({ created_by: 'u1' });
      prisma.file_records.findFirst.mockResolvedValue({ id: 'someone-else' });

      await service.removeAssignmentFile('f1', 'u1');

      expect(remove).not.toHaveBeenCalled();
      expect(prisma.assignment_files.deleteMany).toHaveBeenCalledTimes(1);
    });

    it('INV-STORAGE-006: never purges a legacy-shaped key of a DIFFERENT assignment', async () => {
      prisma.assignment_files.findFirst.mockResolvedValue({
        id: 'f1',
        assignment_id: 'a1',
        file_path: 't1/assignments/a2/uuid-victim.pdf',
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({ created_by: 'u1' });

      await service.removeAssignmentFile('f1', 'u1');

      expect(remove).not.toHaveBeenCalled();
      expect(prisma.assignment_files.deleteMany).toHaveBeenCalledTimes(1);
    });

    it('preserves deletion of a legacy row that never recorded a storage key', async () => {
      prisma.assignment_files.findFirst.mockResolvedValue({
        id: 'f1',
        assignment_id: 'a1',
        file_path: null,
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({ created_by: 'u1' });
      prisma.assignment_files.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.removeAssignmentFile('f1', 'u1');

      expect(result).toEqual({ id: 'f1', deleted: true });
      expect(remove).not.toHaveBeenCalled();
      expect(prisma.assignment_files.deleteMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('removeSubmissionFile (hard delete)', () => {
    it('preserves an admin deleting a graded submission file', async () => {
      prisma.submission_files.findFirst.mockResolvedValue({
        id: 's1',
        submission_id: 'sub1',
        file_path: SUBMISSION_OBJECT,
      });
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'student-graded',
        status: 'graded',
        lms_assignments: {
          created_by: 'teacher-b',
          class_id: 'class-b',
          subject_id: 'subject-b',
        },
      });
      prisma.submission_files.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.removeSubmissionFile('s1', 'admin-a', [
        'admin',
      ]);

      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: {
          profile_id: 'admin-a',
          tenant_id: 't1',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(prisma.assignment_submissions.findFirst).toHaveBeenCalledWith({
        where: { id: 'sub1', tenant_id: 't1' },
        select: {
          student_id: true,
          status: true,
          lms_assignments: {
            select: { created_by: true, class_id: true, subject_id: true },
          },
        },
      });
      expect(prisma.submission_files.deleteMany).toHaveBeenCalledWith({
        where: { id: 's1', tenant_id: 't1' },
      });
      expect(result).toEqual({ id: 's1', deleted: true });
    });

    it('lets a STUDENT delete their OWN submission file', async () => {
      prisma.submission_files.findFirst.mockResolvedValue({
        id: 's1',
        submission_id: 'sub1',
        file_path: SUBMISSION_OBJECT,
      });
      prisma.students.findFirst.mockResolvedValue({ id: 'stu1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'stu1',
        status: 'submitted',
      });
      prisma.submission_files.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.removeSubmissionFile('s1', 'u1');

      expect(prisma.assignment_submissions.findFirst).toHaveBeenCalledWith({
        where: { id: 'sub1', tenant_id: 't1' },
        select: {
          student_id: true,
          status: true,
          lms_assignments: {
            select: { created_by: true, class_id: true, subject_id: true },
          },
        },
      });
      expect(prisma.submission_files.deleteMany).toHaveBeenCalledWith({
        where: { id: 's1', tenant_id: 't1' },
      });
      expect(result).toEqual({ id: 's1', deleted: true });
    });

    it('blocks a STUDENT deleting ANOTHER student submission file (404, no delete)', async () => {
      // horizontal IDOR: file exists in the tenant but belongs to a classmate
      prisma.submission_files.findFirst.mockResolvedValue({
        id: 's1',
        submission_id: 'sub-other',
        file_path: SUBMISSION_OBJECT,
      });
      prisma.students.findFirst.mockResolvedValue({ id: 'stu1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'stu-classmate',
        status: 'submitted',
      });

      await expect(
        service.removeSubmissionFile('s1', 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.submission_files.deleteMany).not.toHaveBeenCalled();
    });

    it('blocks a STUDENT when the submission row is missing (404, no delete)', async () => {
      prisma.submission_files.findFirst.mockResolvedValue({
        id: 's1',
        submission_id: 'sub-gone',
        file_path: SUBMISSION_OBJECT,
      });
      prisma.students.findFirst.mockResolvedValue({ id: 'stu1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);

      await expect(
        service.removeSubmissionFile('s1', 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.submission_files.deleteMany).not.toHaveBeenCalled();
    });

    it('rejects a student deleting evidence after grading', async () => {
      prisma.submission_files.findFirst.mockResolvedValue({
        id: 'graded-file',
        submission_id: 'graded-submission',
        file_path: SUBMISSION_OBJECT,
      });
      prisma.students.findFirst.mockResolvedValue({ id: 'student-graded' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'student-graded',
        status: 'graded',
      });

      await expect(
        service.removeSubmissionFile('graded-file', 'student-user', [
          'student',
        ]),
      ).rejects.toThrow(
        'Graded submission attachments can no longer be changed',
      );

      expect(prisma.submission_files.deleteMany).toHaveBeenCalledTimes(0);
    });

    it('preserves a student deleting a returned file before resubmission', async () => {
      prisma.submission_files.findFirst.mockResolvedValue({
        id: 'returned-file',
        submission_id: 'returned-submission',
        file_path: SUBMISSION_OBJECT,
      });
      prisma.students.findFirst.mockResolvedValue({ id: 'student-revising' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'student-revising',
        status: 'returned',
      });
      prisma.submission_files.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.removeSubmissionFile(
        'returned-file',
        'student-user',
        ['student'],
      );

      expect(result).toEqual({ id: 'returned-file', deleted: true });
      expect(prisma.submission_files.deleteMany).toHaveBeenCalledTimes(1);
      expect(prisma.submission_files.deleteMany).toHaveBeenCalledWith({
        where: { id: 'returned-file', tenant_id: 't1' },
      });
    });

    it('rejects an unrelated plain teacher deleting submission evidence', async () => {
      prisma.submission_files.findFirst.mockResolvedValue({
        id: 'victim-file',
        submission_id: 'victim-submission',
        file_path: SUBMISSION_OBJECT,
      });
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'victim-student',
        status: 'graded',
        lms_assignments: {
          created_by: 'teacher-b',
          class_id: 'class-b',
          subject_id: 'subject-b',
        },
      });
      prisma.class_subjects.findFirst.mockResolvedValue(null);

      await expect(
        service.removeSubmissionFile('victim-file', 'teacher-a', ['teacher']),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.submission_files.deleteMany).toHaveBeenCalledTimes(0);
    });

    it('preserves the assignment owner deleting graded submission evidence', async () => {
      prisma.submission_files.findFirst.mockResolvedValue({
        id: 'owner-file',
        submission_id: 'owner-submission',
        file_path: SUBMISSION_OBJECT,
      });
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'student-graded',
        status: 'graded',
        lms_assignments: {
          created_by: 'teacher-owner',
          class_id: 'class-owned',
          subject_id: 'subject-owned',
        },
      });
      prisma.submission_files.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.removeSubmissionFile(
        'owner-file',
        'teacher-owner',
        ['teacher'],
      );

      expect(result).toEqual({ id: 'owner-file', deleted: true });
      expect(prisma.class_subjects.findFirst).toHaveBeenCalledTimes(0);
      expect(prisma.submission_files.deleteMany).toHaveBeenCalledTimes(1);
    });

    it('throws 404 when not in caller tenant', async () => {
      prisma.submission_files.findFirst.mockResolvedValue(null);
      await expect(
        service.removeSubmissionFile('s1', 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.submission_files.deleteMany).not.toHaveBeenCalled();
    });

    it('F0619-regression: destroys the stored object BEFORE deleting the submission attachment row', async () => {
      prisma.submission_files.findFirst.mockResolvedValue({
        id: 's1',
        submission_id: 'sub1',
        file_path: SUBMISSION_OBJECT,
      });
      prisma.students.findFirst.mockResolvedValue({ id: 'stu1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'stu1',
        status: 'submitted',
      });
      prisma.submission_files.deleteMany.mockResolvedValue({ count: 1 });

      await service.removeSubmissionFile('s1', 'u1');

      expect(storageFrom).toHaveBeenCalledWith('uploads');
      expect(remove).toHaveBeenCalledWith([SUBMISSION_OBJECT]);
      expect(remove.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.submission_files.deleteMany.mock.invocationCallOrder[0],
      );
    });

    it('F0619-regression: keeps the submission attachment row when storage removal fails', async () => {
      remove.mockResolvedValue({ error: { message: 'bucket unavailable' } });
      prisma.submission_files.findFirst.mockResolvedValue({
        id: 's1',
        submission_id: 'sub1',
        file_path: SUBMISSION_OBJECT,
      });
      prisma.students.findFirst.mockResolvedValue({ id: 'stu1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'stu1',
        status: 'submitted',
      });

      await expect(
        service.removeSubmissionFile('s1', 'u1'),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
      expect(prisma.submission_files.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('removeReminder (soft delete)', () => {
    it('soft-deletes a reminder the caller owns (parent assignment creator)', async () => {
      prisma.assignment_reminders.findFirst.mockResolvedValue({
        id: 'r1',
        assignment_id: 'a1',
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({ created_by: 'u1' });
      prisma.assignment_reminders.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.removeReminder('r1', 'u1');

      expect(prisma.assignment_reminders.findFirst).toHaveBeenCalledWith({
        where: { id: 'r1', tenant_id: 't1', deleted_at: null },
        select: { id: true, assignment_id: true },
      });
      expect(prisma.lms_assignments.findFirst).toHaveBeenCalledWith({
        where: { id: 'a1', tenant_id: 't1' },
        select: { created_by: true, class_id: true, subject_id: true },
      });
      expect(prisma.assignment_reminders.updateMany).toHaveBeenCalledWith({
        where: { id: 'r1', tenant_id: 't1', deleted_at: null },
        data: { deleted_at: expect.any(Date) },
      });
      expect(result).toEqual({ id: 'r1', deleted: true });
    });

    it('rejects a non-owner plain teacher (ForbiddenException, no delete)', async () => {
      // object-level IDOR: reminder is in-tenant but the parent assignment was
      // created by ANOTHER teacher; a plain teacher must not delete it.
      prisma.assignment_reminders.findFirst.mockResolvedValue({
        id: 'r1',
        assignment_id: 'a1',
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        created_by: 'owner-teacher',
      });

      await expect(
        service.removeReminder('r1', 'u1', ['teacher']),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.assignment_reminders.updateMany).not.toHaveBeenCalled();
    });

    it('lets a privileged role (admin) delete a foreign-owned reminder', async () => {
      prisma.assignment_reminders.findFirst.mockResolvedValue({
        id: 'r1',
        assignment_id: 'a1',
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        created_by: 'owner-teacher',
      });
      prisma.assignment_reminders.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.removeReminder('r1', 'u1', ['admin']);

      expect(prisma.assignment_reminders.updateMany).toHaveBeenCalledWith({
        where: { id: 'r1', tenant_id: 't1', deleted_at: null },
        data: { deleted_at: expect.any(Date) },
      });
      expect(result).toEqual({ id: 'r1', deleted: true });
    });

    it('throws 404 when reminder is absent / already deleted', async () => {
      prisma.assignment_reminders.findFirst.mockResolvedValue(null);
      await expect(service.removeReminder('r1', 'u1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.lms_assignments.findFirst).not.toHaveBeenCalled();
      expect(prisma.assignment_reminders.updateMany).not.toHaveBeenCalled();
    });

    it('throws 404 when the parent assignment is missing', async () => {
      prisma.assignment_reminders.findFirst.mockResolvedValue({
        id: 'r1',
        assignment_id: 'a1',
      });
      prisma.lms_assignments.findFirst.mockResolvedValue(null);
      await expect(service.removeReminder('r1', 'u1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.assignment_reminders.updateMany).not.toHaveBeenCalled();
    });
  });
});
