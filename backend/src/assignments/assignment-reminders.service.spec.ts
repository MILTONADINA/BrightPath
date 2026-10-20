import { Prisma } from '@prisma/client';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  AssignmentRemindersService,
  MAX_REMINDERS_PER_ASSIGNMENT,
} from './assignment-reminders.service';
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
      $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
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
        take: MAX_REMINDERS_PER_ASSIGNMENT,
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
    const rules = (n: number) =>
      Array.from({ length: n }, () => ({
        reminder_type: 'before_due' as const,
        days_offset: 1,
      }));
    const owned = () =>
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });

    it('INV-TRUTH-004: rejects (409) a POST that would push an assignment past the cap', async () => {
      owned();
      prisma.assignment_reminders.count.mockResolvedValue(
        MAX_REMINDERS_PER_ASSIGNMENT - 30,
      );
      await expect(
        service.createReminders('a1', rules(31), 'u1'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.assignment_reminders.count).toHaveBeenCalledWith({
        where: { assignment_id: 'a1', tenant_id: 't1', deleted_at: null },
      });
      expect(prisma.assignment_reminders.create).not.toHaveBeenCalled();
    });

    it('INV-TRUTH-004: rejects exactly cap existing + 1 new', async () => {
      owned();
      prisma.assignment_reminders.count.mockResolvedValue(
        MAX_REMINDERS_PER_ASSIGNMENT,
      );
      await expect(
        service.createReminders('a1', rules(1), 'u1'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.assignment_reminders.create).not.toHaveBeenCalled();
    });

    it('INV-TRUTH-004: still admits a POST that lands exactly on the cap', async () => {
      owned();
      prisma.assignment_reminders.count.mockResolvedValue(
        MAX_REMINDERS_PER_ASSIGNMENT - 30,
      );
      prisma.assignment_reminders.create.mockResolvedValue({ id: 'r1' });
      await service.createReminders('a1', rules(30), 'u1');
      expect(prisma.assignment_reminders.create).toHaveBeenCalledTimes(30);
    });

    it('INV-CONC-030: locks the tenant-scoped assignment row before counting and inserting', async () => {
      owned();
      prisma.assignment_reminders.create.mockResolvedValue({ id: 'r1' });
      await service.createReminders('a1', rules(1), 'u1');
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      const sql = prisma.$queryRaw.mock.calls[0][0];
      expect(sql.sql).toMatch(/FROM lms_assignments/);
      expect(sql.sql).toMatch(/tenant_id = /);
      expect(sql.sql).toMatch(/FOR UPDATE/);
      expect(sql.values).toEqual(['a1', 't1']);
      const lock = prisma.$queryRaw.mock.invocationCallOrder[0];
      expect(lock).toBeLessThan(
        prisma.assignment_reminders.count.mock.invocationCallOrder[0],
      );
      expect(lock).toBeLessThan(
        prisma.assignment_reminders.create.mock.invocationCallOrder[0],
      );
    });

    it('INV-CONC-030: concurrent POSTs serialize on the lock and cannot both pass the cap', async () => {
      owned();
      const store: unknown[] = [];
      // Model the row lock: the FOR UPDATE query waits for the previous holder
      // and the lock is released only when its transaction ends. Without the
      // lock query both transactions interleave and both pass the count.
      let holder: Promise<void> = Promise.resolve();
      prisma.$transaction.mockImplementation(
        async (fn: (tx: unknown) => Promise<unknown>) => {
          let unlock: () => void = () => undefined;
          const held = new Promise<void>((r) => (unlock = r));
          prisma.$queryRaw.mockImplementationOnce(async () => {
            const prev = holder;
            holder = held;
            await prev;
            return [{ id: 'a1' }];
          });
          try {
            return await fn(prisma);
          } finally {
            unlock();
          }
        },
      );
      prisma.assignment_reminders.count.mockImplementation(async () => {
        await Promise.resolve();
        return store.length;
      });
      prisma.assignment_reminders.create.mockImplementation(async () => {
        await Promise.resolve();
        store.push({});
        return {};
      });
      const results = await Promise.allSettled([
        service.createReminders('a1', rules(60), 'u1'),
        service.createReminders('a1', rules(60), 'u1'),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([
        'fulfilled',
        'rejected',
      ]);
      expect(store.length).toBe(60);
    });

    it('404s (no write) when the assignment row cannot be locked in-tenant', async () => {
      owned();
      prisma.$queryRaw.mockResolvedValue([]);
      await expect(
        service.createReminders('a1', rules(1), 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.assignment_reminders.create).not.toHaveBeenCalled();
    });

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
        where: {
          id: 'r1',
          tenant_id: 't1',
          assignment_id: 'a1',
          deleted_at: null,
        },
        data: { is_enabled: false },
      });
      expect(result).toEqual({ id: 'r1', is_enabled: false });
    });

    it('404s (not 500) when the rule is soft-deleted between the lookup and the write', async () => {
      prisma.assignment_reminders.findFirst.mockResolvedValue({
        id: 'r1',
        assignment_id: 'a1',
      });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
      });
      prisma.assignment_reminders.update.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('gone', {
          code: 'P2025',
          clientVersion: 'test',
        }),
      );
      await expect(
        service.updateReminder('r1', { is_enabled: false }, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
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
