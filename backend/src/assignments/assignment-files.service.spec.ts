import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AssignmentFilesService } from './assignment-files.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AssignmentFilesService', () => {
  let service: AssignmentFilesService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      assignment_files: { findFirst: jest.fn(), deleteMany: jest.fn() },
      submission_files: { findFirst: jest.fn(), deleteMany: jest.fn() },
      students: { findFirst: jest.fn() },
      assignment_submissions: { findFirst: jest.fn() },
      assignment_reminders: { findFirst: jest.fn(), updateMany: jest.fn() },
      lms_assignments: { findFirst: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssignmentFilesService,
        { provide: PrismaService, useValue: prisma },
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
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({ created_by: 'u1' });
      prisma.assignment_files.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.removeAssignmentFile('f1', 'u1');

      expect(prisma.assignment_files.findFirst).toHaveBeenCalledWith({
        where: { id: 'f1', tenant_id: 't1' },
        select: { id: true, assignment_id: true },
      });
      expect(prisma.lms_assignments.findFirst).toHaveBeenCalledWith({
        where: { id: 'a1', tenant_id: 't1' },
        select: { created_by: true },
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
  });

  describe('removeSubmissionFile (hard delete)', () => {
    it('lets a staff caller (no student record) delete by tenant-scope', async () => {
      prisma.submission_files.findFirst.mockResolvedValue({
        id: 's1',
        submission_id: 'sub1',
      });
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.submission_files.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.removeSubmissionFile('s1', 'u1');

      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: { profile_id: 'u1', tenant_id: 't1', deleted_at: null },
        select: { id: true },
      });
      // staff path never resolves the submission ownership chain
      expect(prisma.assignment_submissions.findFirst).not.toHaveBeenCalled();
      expect(prisma.submission_files.deleteMany).toHaveBeenCalledWith({
        where: { id: 's1', tenant_id: 't1' },
      });
      expect(result).toEqual({ id: 's1', deleted: true });
    });

    it('lets a STUDENT delete their OWN submission file', async () => {
      prisma.submission_files.findFirst.mockResolvedValue({
        id: 's1',
        submission_id: 'sub1',
      });
      prisma.students.findFirst.mockResolvedValue({ id: 'stu1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'stu1',
      });
      prisma.submission_files.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.removeSubmissionFile('s1', 'u1');

      expect(prisma.assignment_submissions.findFirst).toHaveBeenCalledWith({
        where: { id: 'sub1', tenant_id: 't1' },
        select: { student_id: true },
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
      });
      prisma.students.findFirst.mockResolvedValue({ id: 'stu1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        student_id: 'stu-classmate',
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
      });
      prisma.students.findFirst.mockResolvedValue({ id: 'stu1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);

      await expect(
        service.removeSubmissionFile('s1', 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.submission_files.deleteMany).not.toHaveBeenCalled();
    });

    it('throws 404 when not in caller tenant', async () => {
      prisma.submission_files.findFirst.mockResolvedValue(null);
      await expect(
        service.removeSubmissionFile('s1', 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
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
        select: { created_by: true },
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
