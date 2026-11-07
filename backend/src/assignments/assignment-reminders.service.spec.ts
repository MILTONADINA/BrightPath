import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { AssignmentRemindersService } from './assignment-reminders.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AssignmentRemindersService', () => {
  let service: AssignmentRemindersService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      lms_assignments: { findFirst: jest.fn() },
      classes: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-1' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
      },
      assignment_reminders: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(),
        update: jest.fn(),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'a1' }]),
      $transaction: jest.fn((arg: any) =>
        typeof arg === 'function' ? arg(prisma) : Promise.all(arg),
      ),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AssignmentRemindersService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AssignmentRemindersService);
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
  });

  afterEach(() => jest.clearAllMocks());

  describe('listReminders', () => {
    it('lists tenant-scoped, non-deleted reminders for an in-tenant assignment', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_reminders.findMany.mockResolvedValue([{ id: 'r1' }]);

      const result = await service.listReminders('a1', 'u1');

      expect(prisma.assignment_reminders.findMany).toHaveBeenCalledWith({
        where: { assignment_id: 'a1', tenant_id: 't1', deleted_at: null },
        orderBy: { created_at: 'asc' },
        take: 100,
      });
      expect(result).toEqual([{ id: 'r1' }]);
    });

    it('throws 404 for a cross-tenant assignment id', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue(null);
      await expect(service.listReminders('a1', 'u1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.assignment_reminders.findMany).not.toHaveBeenCalled();
    });

    it('rejects a caller with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.listReminders('a1', 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('createReminders', () => {
    it("R15: a plain teacher cannot manage reminders on ANOTHER teacher's assignment", async () => {
      const { ForbiddenException } = require('@nestjs/common');
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'other-teacher',
      });
      await expect(
        service.createReminders(
          'a1',
          [{ reminder_type: 'before_due', days_offset: 1 }],
          'u1',
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.assignment_reminders.create).not.toHaveBeenCalled();
    });

    it('sets server tenant_id + assignment_id and defaults is_enabled', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_reminders.create.mockResolvedValue({ id: 'r1' });

      const result = await service.createReminders(
        'a1',
        [{ reminder_type: 'before_due', days_offset: 1 }],
        'u1',
      );

      expect(prisma.assignment_reminders.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 't1',
          assignment_id: 'a1',
          reminder_type: 'before_due',
          days_offset: 1,
          message_template: null,
          is_enabled: true,
        },
      });
      expect(result).toEqual([{ id: 'r1' }]);
    });

    it('honours an explicit is_enabled=false and message_template', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_reminders.create.mockResolvedValue({ id: 'r1' });

      await service.createReminders(
        'a1',
        [
          {
            reminder_type: 'not_started',
            days_offset: 0,
            message_template: 'Get started!',
            is_enabled: false,
          },
        ],
        'u1',
      );

      expect(prisma.assignment_reminders.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 't1',
          assignment_id: 'a1',
          reminder_type: 'not_started',
          days_offset: 0,
          message_template: 'Get started!',
          is_enabled: false,
        },
      });
    });

    it('throws 404 for a cross-tenant assignment id (no write)', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue(null);
      await expect(
        service.createReminders(
          'a1',
          [{ reminder_type: 'before_due', days_offset: 1 }],
          'u1',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.assignment_reminders.create).not.toHaveBeenCalled();
    });

    // INV-TRUTH-004: listReminders returns one capped page, so the rule count
    // must be bounded at write time. Without a cap the list silently truncates.
    it('refuses a create that would exceed the 100-rule cap, before any insert', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_reminders.count.mockResolvedValue(100);
      await expect(
        service.createReminders(
          'a1',
          [{ reminder_type: 'before_due', days_offset: 1 }],
          'u1',
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.assignment_reminders.create).not.toHaveBeenCalled();
    });

    it('counts the whole batch, so a batch crossing the cap is refused', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_reminders.count.mockResolvedValue(99);
      await expect(
        service.createReminders(
          'a1',
          [
            { reminder_type: 'before_due', days_offset: 1 },
            { reminder_type: 'before_due', days_offset: 2 },
          ],
          'u1',
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.assignment_reminders.create).not.toHaveBeenCalled();
    });

    it('locks the parent assignment FOR UPDATE before counting and inserting', async () => {
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_reminders.count.mockResolvedValue(99);
      prisma.assignment_reminders.create.mockResolvedValue({ id: 'r1' });

      await service.createReminders(
        'a1',
        [{ reminder_type: 'before_due', days_offset: 1 }],
        'u1',
      );

      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(prisma.$queryRaw.mock.calls[0][0].sql).toMatch(/FOR UPDATE/);
      expect(prisma.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.assignment_reminders.count.mock.invocationCallOrder[0],
      );
      expect(prisma.assignment_reminders.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('updateReminder', () => {
    it('updates only the supplied fields after asserting in-tenant + ownership', async () => {
      prisma.assignment_reminders.findFirst.mockResolvedValue({
        id: 'r1',
        assignment_id: 'a1',
      });
      // The parent assignment is owned by the caller (ownership passes).
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_reminders.update.mockResolvedValue({
        id: 'r1',
        is_enabled: false,
      });

      const result = await service.updateReminder(
        'r1',
        { is_enabled: false },
        'u1',
      );

      expect(prisma.assignment_reminders.findFirst).toHaveBeenCalledWith({
        where: { id: 'r1', tenant_id: 't1', deleted_at: null },
        select: { id: true, assignment_id: true },
      });
      expect(prisma.assignment_reminders.update).toHaveBeenCalledWith({
        where: { id: 'r1', tenant_id: 't1', assignment_id: 'a1' },
        data: { is_enabled: false },
      });
      expect(result).toEqual({ id: 'r1', is_enabled: false });
    });

    it('throws 404 for a cross-tenant reminder id (no write)', async () => {
      prisma.assignment_reminders.findFirst.mockResolvedValue(null);
      await expect(
        service.updateReminder('r1', { is_enabled: false }, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.assignment_reminders.update).not.toHaveBeenCalled();
    });

    it('rejects a caller with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.updateReminder('r1', { is_enabled: false }, 'u1'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
