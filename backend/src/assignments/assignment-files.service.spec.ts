import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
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
      assignment_reminders: { findFirst: jest.fn(), updateMany: jest.fn() },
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
    it('deletes a tenant-owned assignment file', async () => {
      prisma.assignment_files.findFirst.mockResolvedValue({ id: 'f1' });
      prisma.assignment_files.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.removeAssignmentFile('f1', 'u1');

      expect(prisma.assignment_files.findFirst).toHaveBeenCalledWith({
        where: { id: 'f1', tenant_id: 't1' },
        select: { id: true },
      });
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
    it('deletes a tenant-owned submission file', async () => {
      prisma.submission_files.findFirst.mockResolvedValue({ id: 's1' });
      prisma.submission_files.deleteMany.mockResolvedValue({ count: 1 });

      const result = await service.removeSubmissionFile('s1', 'u1');

      expect(prisma.submission_files.deleteMany).toHaveBeenCalledWith({
        where: { id: 's1', tenant_id: 't1' },
      });
      expect(result).toEqual({ id: 's1', deleted: true });
    });

    it('throws 404 when not in caller tenant', async () => {
      prisma.submission_files.findFirst.mockResolvedValue(null);
      await expect(
        service.removeSubmissionFile('s1', 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('removeReminder (soft delete)', () => {
    it('soft-deletes a tenant-owned reminder', async () => {
      prisma.assignment_reminders.findFirst.mockResolvedValue({ id: 'r1' });
      prisma.assignment_reminders.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.removeReminder('r1', 'u1');

      expect(prisma.assignment_reminders.findFirst).toHaveBeenCalledWith({
        where: { id: 'r1', tenant_id: 't1', deleted_at: null },
        select: { id: true },
      });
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
      expect(prisma.assignment_reminders.updateMany).not.toHaveBeenCalled();
    });
  });
});
