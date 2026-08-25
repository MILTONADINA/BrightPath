import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { CommunicationExtendedMessagesService } from './communication-extended-messages.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';
import { CommunicationBroadcastDispatchService } from './communication-broadcast-dispatch.service';
import { CommunicationPolicyService } from './communication-policy.service';

describe('CommunicationExtendedMessagesService', () => {
  let service: CommunicationExtendedMessagesService;
  let prisma: {
    students: { findFirst: jest.Mock };
    guardians: { findFirst: jest.Mock };
    user_roles: { findMany: jest.Mock };
    profiles: { findMany: jest.Mock };
    messages: { create: jest.Mock; findFirst: jest.Mock };
    message_recipients: { updateMany: jest.Mock };
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };
  let notifications: { sendNotification: jest.Mock };
  let dispatch: { dispatch: jest.Mock };
  let policy: {
    assertCanBroadcast: jest.Mock;
    assertParentCanMessage: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      students: {
        // The service's own existence check matches by id only; the guardian
        // helper's STUDENT-self check additionally requires profile_id == userId
        // (a parent has no own-student row, so that arm returns null for them).
        findFirst: jest.fn().mockImplementation((args) => {
          if (args?.where?.profile_id) return Promise.resolve(null);
          return Promise.resolve({
            id: 's-1',
            organization_id: 'school-a',
            first_name: 'Ada',
            last_name: 'Lovelace',
          });
        }),
      },
      guardians: {
        // Default: the parent IS linked to the named student (happy path).
        findFirst: jest.fn().mockResolvedValue({ id: 'g-1' }),
      },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([{ user_id: 'admin-1' }]),
      },
      profiles: {
        findMany: jest
          .fn()
          .mockImplementation((args) =>
            Promise.resolve(
              (args.where.id.in as string[]).map((id) => ({ id })),
            ),
          ),
      },
      messages: {
        create: jest.fn().mockResolvedValue({ id: 'msg-1' }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      message_recipients: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(
      (run: (tx: typeof prisma) => Promise<unknown>) => run(prisma),
    );
    notifications = {
      sendNotification: jest.fn().mockResolvedValue(undefined),
    };
    dispatch = {
      dispatch: jest
        .fn()
        .mockResolvedValue({ id: 'b-1', status: 'sent', recipientCount: 3 }),
    };
    // Policy enforcement is unit-tested in communication-policy(.service).spec;
    // here it is a pass-through so the dispatch/persist behaviour is isolated —
    // but we assert the CANONICAL audience it is called with (bypass fix).
    policy = {
      assertCanBroadcast: jest.fn().mockResolvedValue(undefined),
      assertParentCanMessage: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationExtendedMessagesService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationService, useValue: notifications },
        { provide: CommunicationBroadcastDispatchService, useValue: dispatch },
        { provide: CommunicationPolicyService, useValue: policy },
      ],
    }).compile();
    service = module.get(CommunicationExtendedMessagesService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('broadcast', () => {
    it('403s a non-admin broadcasting to the whole tenant (all)', async () => {
      await expect(
        service.broadcast('t-1', 'u-1', { body: 'hi', recipientType: 'all' }, [
          'teacher',
        ]),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(dispatch.dispatch).not.toHaveBeenCalled();
    });

    it('403s a non-admin broadcasting to all_staff', async () => {
      await expect(
        service.broadcast(
          't-1',
          'u-1',
          { body: 'hi', recipientType: 'all_staff' },
          ['finance'],
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('lets an admin broadcast to the whole tenant', async () => {
      await service.broadcast(
        't-1',
        'u-1',
        { body: 'Snow day', recipientType: 'all' },
        ['principal'],
      );
      expect(dispatch.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          recipient_type: 'all',
          tenant_id: 't-1',
          capability_roles: expect.arrayContaining(['admin', 'teacher']),
        }),
      );
    });

    it('maps all_parents to a role-filtered dispatch with the caller tenant', async () => {
      const res = await service.broadcast('t-1', 'u-1', {
        body: 'School closed',
        recipientType: 'all_parents',
      });
      expect(dispatch.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 't-1',
          sender_id: 'u-1',
          message: 'School closed',
          recipient_type: 'role',
          filter_ids: ['parent'],
        }),
      );
      expect(res).toEqual({
        message: { id: 'b-1', status: 'sent' },
        recipientCount: 3,
      });
    });

    it('maps all_teachers to the teaching-role cluster, not a literal role', async () => {
      await service.broadcast('t-1', 'u-1', {
        body: 'Staff meeting at 4pm',
        recipientType: 'all_teachers',
      });
      expect(dispatch.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          tenant_id: 't-1',
          recipient_type: 'role',
          filter_ids: expect.arrayContaining(['teacher', 'hod', 'principal']),
        }),
      );
    });

    it('passes the audience through as a role when unmapped', async () => {
      await service.broadcast('t-1', 'u-1', {
        body: 'hi',
        recipientType: 'nurse',
      });
      expect(dispatch.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          recipient_type: 'role',
          filter_ids: ['nurse'],
        }),
      );
    });

    // --- Singular-role bypass (HIGH): a bare role fans out to the same whole
    // cohort as its compound label, so gates must run on the CANONICAL audience.
    it('canonicalizes singular "parent" to all_parents for the policy gate', async () => {
      await service.broadcast(
        't-1',
        'u-1',
        { body: 'Hi parents', recipientType: 'parent' },
        ['teacher'],
      );
      expect(policy.assertCanBroadcast).toHaveBeenCalledWith(
        't-1',
        ['teacher'],
        'all_parents',
      );
      expect(dispatch.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          recipient_type: 'role',
          filter_ids: ['parent'],
        }),
      );
    });

    it('canonicalizes singular "hod" to the all_teachers cluster', async () => {
      await service.broadcast(
        't-1',
        'u-1',
        { body: 'Meeting', recipientType: 'hod' },
        ['principal'],
      );
      expect(policy.assertCanBroadcast).toHaveBeenCalledWith(
        't-1',
        ['principal'],
        'all_teachers',
      );
      expect(dispatch.dispatch).toHaveBeenCalledWith(
        expect.objectContaining({
          recipient_type: 'role',
          filter_ids: expect.arrayContaining(['teacher', 'hod', 'principal']),
        }),
      );
    });

    it('403s a non-admin using singular "admin" (canonicalized to all_staff)', async () => {
      await expect(
        service.broadcast(
          't-1',
          'u-1',
          { body: 'hi', recipientType: 'admin' },
          ['teacher'],
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      // admin-only guard fires BEFORE the policy gate and before any dispatch
      expect(policy.assertCanBroadcast).not.toHaveBeenCalled();
      expect(dispatch.dispatch).not.toHaveBeenCalled();
    });

    // --- Audience role map (#28) ---------------------------------------
    // filter_ids is resolved by an EXACT `IN` against user_roles.role, with no
    // alias/implication normalization anywhere downstream
    // (communication-broadcast-recipient.helper.ts:44-51). A role missing from
    // the map is therefore not "defaulted" — it is UNREACHABLE, while
    // recipient_count still reports a successful send. The map used to be five
    // literals (teacher/hod/principal/admin/finance).
    const filterIdsFor = async (recipientType: string): Promise<string[]> => {
      await service.broadcast('t-1', 'u-1', { body: 'hi', recipientType }, [
        'principal',
      ]);
      const calls = dispatch.dispatch.mock.calls;
      return calls[calls.length - 1][0].filter_ids as string[];
    };

    it('all_staff reaches every staff role, incl. bursar/deputy_principal/nurse', async () => {
      const ids = await filterIdsFor('all_staff');
      expect(ids).toEqual(
        expect.arrayContaining([
          'bursar',
          'deputy_principal',
          'nurse',
          'exam_officer',
          'class_teacher',
          'hod_tvet',
          'lecturer',
          'instructor',
          'librarian',
          'school_admin',
          'admin',
          'finance',
          'teacher',
          'hod',
          'principal',
        ]),
      );
      // A staff notice must never fan out to families or to the platform.
      expect(ids).not.toContain('parent');
      expect(ids).not.toContain('student');
      expect(ids).not.toContain('platform_admin');
      expect(ids).not.toContain('vendor');
    });

    it('all_teachers reaches class_teacher and hod_tvet, not admin/finance', async () => {
      const ids = await filterIdsFor('all_teachers');
      expect(ids).toEqual(
        expect.arrayContaining([
          'teacher',
          'class_teacher',
          'hod',
          'hod_tvet',
          'lecturer',
          'instructor',
        ]),
      );
      expect(ids).not.toContain('admin');
      expect(ids).not.toContain('finance');
      expect(ids).not.toContain('nurse');
      expect(ids).not.toContain('parent');
    });

    it('matches legacy ALIAS rows too (head_of_department, headmaster)', async () => {
      // Nothing normalizes user_roles.role before the `IN`, so the alias string
      // itself must appear in the filter or those rows are silently missed.
      const staff = await filterIdsFor('all_staff');
      expect(staff).toEqual(
        expect.arrayContaining([
          'head_of_department',
          'headmaster',
          'accountant',
        ]),
      );
      const teaching = await filterIdsFor('all_teachers');
      expect(teaching).toEqual(
        expect.arrayContaining(['head_of_department', 'headmaster']),
      );
      // ...but a finance alias is staff-only, never a "teacher".
      expect(teaching).not.toContain('accountant');
    });

    it('a tenant staffed only by a bursar + class_teacher still has recipients', async () => {
      // Emulates the downstream resolution verbatim: user_roles.findMany({
      // where: { tenant_id, role: { in: filter_ids } } }) — a literal match.
      const roster = [
        { user_id: 'u-bursar', role: 'bursar' },
        { user_id: 'u-form', role: 'class_teacher' },
      ];
      dispatch.dispatch.mockImplementation((input: { filter_ids?: string[] }) =>
        Promise.resolve({
          id: 'b-2',
          status: 'queued',
          recipientCount: roster.filter((r) =>
            (input.filter_ids ?? []).includes(r.role),
          ).length,
        }),
      );
      const staff = await service.broadcast(
        't-1',
        'u-1',
        { body: 'Payday moved', recipientType: 'all_staff' },
        ['principal'],
      );
      expect(staff.recipientCount).toBe(2);
      const teachers = await service.broadcast(
        't-1',
        'u-1',
        { body: 'Staff briefing', recipientType: 'all_teachers' },
        ['principal'],
      );
      expect(teachers.recipientCount).toBe(1);
    });
  });

  describe('parentToSchool', () => {
    it('persists a tenant-scoped message and notifies admins', async () => {
      const res = await service.parentToSchool('t-1', 'parent-1', {
        studentId: 's-1',
        body: 'Please call me',
      });
      expect(prisma.students.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 's-1', tenant_id: 't-1', deleted_at: null },
        }),
      );
      const createArg = prisma.messages.create.mock.calls[0][0];
      expect(createArg.data.tenant_id).toBe('t-1');
      expect(createArg.data.sender_id).toBe('parent-1');
      expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 't-1',
            OR: [{ organization_id: 'school-a' }, { organization_id: null }],
          }),
        }),
      );
      expect(prisma.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 't-1',
            organization_id: 'school-a',
          }),
        }),
      );
      expect(notifications.sendNotification).toHaveBeenCalledTimes(1);
      expect(res).toEqual({ success: true, messageId: 'msg-1' });
      expect(prisma.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        expect.objectContaining({ isolationLevel: 'Serializable' }),
      );
      expect(prisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.messages.findFirst.mock.invocationCallOrder[0],
      );
      expect(
        prisma.messages.findFirst.mock.invocationCallOrder[0],
      ).toBeLessThan(prisma.messages.create.mock.invocationCallOrder[0]);
    });

    it('idempotency: a recent duplicate returns the existing message (no create or push)', async () => {
      prisma.messages.findFirst.mockResolvedValueOnce({ id: 'msg-existing' });

      const res = await service.parentToSchool('t-1', 'parent-1', {
        studentId: 's-1',
        body: 'Please call me',
      });

      // dedup keyed on tenant + sender + subject + body within a 30s window
      const where = prisma.messages.findFirst.mock.calls[0][0].where;
      expect(where).toMatchObject({
        tenant_id: 't-1',
        sender_id: 'parent-1',
        subject: 'Parent message re: Ada Lovelace',
        body: 'Please call me',
      });
      expect(where.sent_at.gte).toBeInstanceOf(Date);
      // suppresses the duplicate create + admin push
      expect(prisma.messages.create).not.toHaveBeenCalled();
      expect(notifications.sendNotification).not.toHaveBeenCalled();
      expect(res).toEqual({ success: true, messageId: 'msg-existing' });
    });

    it('rejects a student outside the caller tenant', async () => {
      prisma.students.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.parentToSchool('t-1', 'parent-1', {
          studentId: 's-x',
          body: 'x',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.messages.create).not.toHaveBeenCalled();
    });

    it('asserts guardian linkage and persists when the parent IS linked', async () => {
      const res = await service.parentToSchool(
        't-1',
        'parent-1',
        { studentId: 's-1', body: 'Please call me' },
        ['parent'],
      );
      // guardian-linkage helper queried with the caller + named student, tenant-scoped
      const where = prisma.guardians.findFirst.mock.calls[0][0].where;
      expect(where).toMatchObject({
        user_id: 'parent-1',
        tenant_id: 't-1',
        student_guardians: {
          some: { student_id: 's-1', tenant_id: 't-1' },
        },
      });
      expect(prisma.messages.create).toHaveBeenCalledTimes(1);
      expect(res).toEqual({ success: true, messageId: 'msg-1' });
    });

    it('rejects (403, no message) when the parent is NOT linked to the named student', async () => {
      prisma.guardians.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.parentToSchool(
          't-1',
          'parent-1',
          { studentId: 's-1', body: 'spying' },
          ['parent'],
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.messages.create).not.toHaveBeenCalled();
      expect(prisma.messages.findFirst).not.toHaveBeenCalled();
      expect(notifications.sendNotification).not.toHaveBeenCalled();
    });

    it('staff caller bypasses the guardian-linkage check', async () => {
      const res = await service.parentToSchool(
        't-1',
        'admin-9',
        { studentId: 's-1', body: 'note' },
        ['admin'],
      );
      // staff short-circuit inside validateParentChildAccess -> no guardian lookup
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
      expect(prisma.messages.create).toHaveBeenCalledTimes(1);
      expect(res).toEqual({ success: true, messageId: 'msg-1' });
    });

    it('R77: THROWS (does not silently persist an undeliverable message) when no staff can receive it', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([]);

      // Previously persisted with zero recipients + returned success:true —
      // a parent told the message was sent when it went nowhere.
      await expect(
        service.parentToSchool('t-1', 'parent-1', {
          studentId: 's-1',
          body: 'Hello',
        }),
      ).rejects.toThrow(/No school staff/i);
      expect(prisma.messages.create).not.toHaveBeenCalled();
      expect(notifications.sendNotification).not.toHaveBeenCalled();
    });

    it('dedupes admin ids before notifying', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { user_id: 'admin-1' },
        { user_id: 'admin-1' },
        { user_id: 'admin-2' },
      ]);

      await service.parentToSchool('t-1', 'parent-1', {
        studentId: 's-1',
        body: 'Hi',
      });

      // 2 unique admins -> 2 notifications, recipients createMany has 2 rows.
      expect(notifications.sendNotification).toHaveBeenCalledTimes(2);
      const createArg = prisma.messages.create.mock.calls[0][0];
      expect(createArg.data.message_recipients.createMany.data).toHaveLength(2);
    });

    it('INV-TRUTH-004: does not let duplicate role rows consume a pre-dedupe staff cap', async () => {
      const rows = [
        ...Array.from({ length: 200 }, () => ({ user_id: 'admin-1' })),
        { user_id: 'admin-after-old-cap' },
      ];
      prisma.user_roles.findMany.mockImplementationOnce(async (args) => {
        let selected = rows;
        if (args.distinct?.includes('user_id')) {
          selected = [
            ...new Map(rows.map((row) => [row.user_id, row])).values(),
          ];
        }
        return args.take ? selected.slice(0, args.take) : selected;
      });

      await service.parentToSchool('t-1', 'parent-1', {
        studentId: 's-1',
        body: 'Please help',
      });

      const recipients =
        prisma.messages.create.mock.calls[0][0].data.message_recipients
          .createMany.data;
      expect(recipients).toEqual(
        expect.arrayContaining([
          { recipient_id: 'admin-1', tenant_id: 't-1' },
          { recipient_id: 'admin-after-old-cap', tenant_id: 't-1' },
        ]),
      );
      expect(notifications.sendNotification).toHaveBeenCalledTimes(2);
    });
  });

  describe('archiveMessage', () => {
    it('stamps archived_at for the calling recipient, scoped', async () => {
      const res = await service.archiveMessage('t-1', 'u-1', 'm-1');

      expect(prisma.message_recipients.updateMany).toHaveBeenCalledWith({
        where: {
          message_id: 'm-1',
          recipient_id: 'u-1',
          tenant_id: 't-1',
          archived_at: null,
        },
        data: { archived_at: expect.any(Date) },
      });
      expect(res).toEqual({ success: true, archived: 1 });
    });
  });
});
