import { COMM_CAPABILITY_NOT_GRANTED } from './outbox/comm-capability-grants';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { announcementViewerWhere } from './announcement-organization-visibility.helper';
import {
  announcementOrganizationWhere,
  createOrganizationAnnouncement,
  resolveAnnouncementCreateOrganization,
  updateOrganizationAnnouncement,
} from './announcement-organization-scope.helper';
import { mergeAnnouncementDepartmentScope } from './announcement-department-scope.helper';
import { canonicalAudience } from './comm-messages-audience';
import { resolveCommPermissionChannel } from './comm-send-permission-channel.helper';
import { CommSendPermissionGuard } from './comm-send-permission.guard';
import { resolveBroadcastRecipients } from './communication-broadcast-recipient.helper';
import { resolveCommunicationRecipientScope } from './communication-recipient-scope.helper';
import { CommunicationRolePermissionsService } from './communication-role-permissions.service';
import { CommMessageFolder } from './dto/comm-messages.dto';
import {
  isTransientEmailError,
  runEmailSendWithRetry,
} from './email/email-retry.util';
import { EmailTemplatesService } from './email/email-templates.service';
import { listMessages } from './messages-list.helper';
import { MessagesService } from './messages.service';
import { dropExplicitSmsOptOuts } from './sms/sms-consent.helper';
import { loadScopedGuardianPhones } from './sms/sms-recipient-materialization.helper';

describe('communication current canonical coverage closure', () => {
  describe('announcement organization and department scope', () => {
    it('returns an empty organization predicate without authorizing role rows', () => {
      expect(announcementOrganizationWhere([])).toEqual({
        organization_id: { in: [] },
      });
    });

    it('rejects an incomplete create context before querying', async () => {
      await expect(
        resolveAnnouncementCreateOrganization({} as never, '', 'actor-a', []),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('derives the sole active school for tenant-wide authority', async () => {
      const prisma = {
        profiles: {
          findFirst: jest.fn().mockResolvedValue({ organization_id: null }),
        },
        organizations: {
          findMany: jest.fn().mockResolvedValue([{ id: 'school-a' }]),
        },
      };

      await expect(
        resolveAnnouncementCreateOrganization(
          prisma as never,
          'tenant-a',
          'actor-a',
          [{ role: 'admin', organization_id: null }],
        ),
      ).resolves.toBe('school-a');
    });

    it('rejects a target class outside the derived school', async () => {
      const prisma = {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-a' }),
          findFirst: jest
            .fn()
            .mockResolvedValue({ organization_id: 'school-a' }),
        },
        classes: { findFirst: jest.fn().mockResolvedValue(null) },
        announcements: { create: jest.fn() },
      };

      await expect(
        createOrganizationAnnouncement(
          prisma as never,
          { title: 'Foreign class', target_class_id: 'class-b' } as never,
          'actor-a',
          [{ role: 'admin', organization_id: 'school-a' }],
        ),
      ).rejects.toThrow('outside its organization');
      expect(prisma.announcements.create).not.toHaveBeenCalled();
    });

    it('reports update compare-and-set misses as not found', async () => {
      const prisma = {
        announcements: {
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          findFirst: jest.fn(),
        },
      };
      await expect(
        updateOrganizationAnnouncement(
          prisma as never,
          'announcement-a',
          { content: 'new body' },
          'tenant-a',
          [{ role: 'admin', organization_id: 'school-a' }],
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('reports a vanished post-update row as not found', async () => {
      const prisma = {
        announcements: {
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findFirst: jest.fn().mockResolvedValue(null),
        },
      };
      await expect(
        updateOrganizationAnnouncement(
          prisma as never,
          'announcement-a',
          { is_published: true },
          'tenant-a',
          [{ role: 'admin', organization_id: 'school-a' }],
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('preserves a singular existing AND while merging department scope', () => {
      expect(
        mergeAnnouncementDepartmentScope(
          { AND: { tenant_id: 'tenant-a' } },
          { department_id: 'department-a' },
        ),
      ).toEqual({
        AND: [{ tenant_id: 'tenant-a' }, { department_id: 'department-a' }],
      });
    });

    it('builds the tenant-wide organization visibility branch', async () => {
      const now = new Date('2026-08-25T12:00:00.000Z');
      await expect(
        announcementViewerWhere({} as never, {
          tenantId: 'tenant-a',
          roleRows: [{ role: 'admin', organization_id: null }],
          now,
        }),
      ).resolves.toMatchObject({ organization_id: { not: null } });
    });
  });

  describe('recipient and send policy edges', () => {
    it('canonicalizes the singular student audience', () => {
      expect(canonicalAudience(' STUDENT ')).toBe('all_students');
    });

    it('does not invent a draft channel without a route id', async () => {
      await expect(
        resolveCommPermissionChannel(
          {} as never,
          { communicationIdParam: 'id' },
          { params: {} },
          'tenant-a',
        ),
      ).resolves.toBeNull();
    });

    it('requires sender identity before reserving a configured daily slot', async () => {
      const reflector = {
        getAllAndOverride: jest.fn().mockReturnValue({
          kind: 'send',
          channel: 'sms',
        }),
      };
      const prisma = {
        communication_role_permissions: {
          findMany: jest.fn().mockResolvedValue([
            {
              role: 'admin',
              channel: 'sms',
              can_send: true,
              can_broadcast: true,
              requires_approval: false,
              daily_limit: 1,
            },
          ]),
        },
      };
      const request = {
        user: { tenant_id: 'tenant-a' },
        authorizedRoles: ['admin'],
        authorizedRoleRows: [{ role: 'admin', organization_id: null }],
        organizationScope: { tenantWide: true, organizationIds: [] },
      };
      const context = {
        getHandler: () => undefined,
        getClass: () => undefined,
        switchToHttp: () => ({ getRequest: () => request }),
      };

      // FR-024: a capability is held by an actor, so a request with no sender
      // identity is refused before the grant source, the matrix or any slot.
      const grants = { isGranted: jest.fn().mockResolvedValue(true) };
      await expect(
        new CommSendPermissionGuard(
          reflector as never,
          prisma as never,
          grants,
        ).canActivate(context as never),
      ).rejects.toThrow(COMM_CAPABILITY_NOT_GRANTED);
      expect(grants.isGranted).not.toHaveBeenCalled();
      expect(
        prisma.communication_role_permissions.findMany,
      ).not.toHaveBeenCalled();
    });

    it('returns no recipients for an empty explicit audience', async () => {
      await expect(
        resolveBroadcastRecipients(
          {} as never,
          'tenant-a',
          'school-a',
          'explicit',
          [],
        ),
      ).resolves.toEqual([]);
    });

    it('fails closed when a scoped actor has no authorized school', async () => {
      await expect(
        resolveCommunicationRecipientScope({} as never, 'tenant-a', undefined, {
          tenantWide: false,
          organizationIds: [],
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('requires a school choice when scoped authority spans schools', async () => {
      await expect(
        resolveCommunicationRecipientScope({} as never, 'tenant-a', undefined, {
          tenantWide: false,
          organizationIds: ['school-a', 'school-b'],
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects an explicitly requested foreign school', async () => {
      await expect(
        resolveCommunicationRecipientScope(
          {} as never,
          'tenant-a',
          'school-b',
          { tenantWide: false, organizationIds: ['school-a'] },
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('persists an explicit approval requirement on an existing matrix row', async () => {
      const tx = {
        communication_role_permissions: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'permission-a',
              tenant_id: 'tenant-a',
              role: 'teacher',
              channel: 'email',
              can_send: true,
              can_broadcast: false,
              requires_approval: false,
              daily_limit: null,
              created_at: null,
              updated_at: null,
            },
          ]),
          update: jest.fn().mockResolvedValue({
            id: 'permission-a',
            role: 'teacher',
            channel: 'email',
            requires_approval: true,
            created_at: null,
            updated_at: null,
          }),
        },
        // tenancy-lifecycle FR-003: the change bumps the tenant authority
        // generation and audits the bump in the same transaction.
        $queryRaw: jest.fn().mockResolvedValue([{ generation: BigInt(2) }]),
        audit_logs: { create: jest.fn().mockResolvedValue({}) },
      };
      const prisma = {
        $transaction: jest.fn(
          (operation: (client: typeof tx) => Promise<unknown>) => operation(tx),
        ),
      };
      await new CommunicationRolePermissionsService(prisma as never).upsert(
        'tenant-a',
        {
          role: 'teacher',
          requires_approval: true,
        },
      );
      expect(tx.communication_role_permissions.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'permission-a', tenant_id: 'tenant-a' },
          data: expect.objectContaining({ requires_approval: true }),
        }),
      );
    });
  });

  describe('message projection and delegation edges', () => {
    it('projects a sent row with no in-tenant sender and all recipients read', async () => {
      const timestamp = new Date('2026-08-25T10:00:00.000Z');
      const prisma = {
        messages: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'message-a',
              tenant_id: 'tenant-a',
              sender_id: 'sender-a',
              subject: 'Update',
              body: 'Body',
              parent_message_id: null,
              sent_at: timestamp,
              created_at: timestamp,
              users: null,
              message_recipients: [
                {
                  recipient_id: 'recipient-a',
                  read_at: timestamp,
                  archived_at: null,
                  users: {
                    tenant_id: 'tenant-a',
                    first_name: 'One',
                    last_name: 'Parent',
                    avatar_url: null,
                  },
                },
                {
                  recipient_id: 'recipient-b',
                  read_at: timestamp,
                  archived_at: null,
                  users: {
                    tenant_id: 'tenant-a',
                    first_name: 'Two',
                    last_name: 'Parent',
                    avatar_url: null,
                  },
                },
              ],
            },
          ]),
          count: jest.fn().mockResolvedValue(1),
        },
        // FR-001 hidden-counterpart lookups: no block, no counterpart roles, so
        // nothing is hidden from the sender's view.
        message_recipients: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { recipient_id: 'recipient-a' },
              { recipient_id: 'recipient-b' },
            ]),
        },
        comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
        user_roles: { findMany: jest.fn().mockResolvedValue([]) },
        $queryRaw: jest.fn().mockResolvedValue([]),
      };

      const result = await listMessages(
        prisma as never,
        'sender-a',
        'tenant-a',
        1,
        25,
        CommMessageFolder.SENT,
      );
      expect(result.data[0]).toMatchObject({
        sender: null,
        is_read: true,
        read_at: null,
      });
    });

    it('delegates mark-as-unread without altering its scope', async () => {
      const thread = {
        markAsUnread: jest.fn().mockResolvedValue({ count: 1 }),
      };
      const service = new MessagesService(
        {} as never,
        thread as never,
        {} as never,
      );
      await expect(
        service.markAsUnread('message-a', 'user-a', 'tenant-a'),
      ).resolves.toEqual({ count: 1 });
      expect(thread.markAsUnread).toHaveBeenCalledWith(
        'message-a',
        'user-a',
        'tenant-a',
      );
    });
  });

  describe('email retry and SMS materialization edges', () => {
    afterEach(() => jest.useRealTimers());

    it('recognizes status and object-message transient provider failures', () => {
      expect(isTransientEmailError({ status: 503 })).toBe(true);
      expect(isTransientEmailError({ message: 'socket hang up' })).toBe(true);
    });

    it('backs off once after a pre-send failure and returns the provider acknowledgement', async () => {
      jest.useFakeTimers();
      const send = jest
        .fn()
        .mockRejectedValueOnce(
          Object.assign(new TypeError('fetch failed'), {
            cause: { code: 'ECONNREFUSED' },
          }),
        )
        .mockResolvedValueOnce({ data: { id: ' accepted-a ' }, error: null });
      const logger = {
        warn: jest.fn(),
        error: jest.fn(),
        log: jest.fn(),
      };
      const outcome = runEmailSendWithRetry(send, logger);
      await jest.runAllTimersAsync();
      await expect(outcome).resolves.toEqual({
        success: true,
        messageId: 'accepted-a',
      });
      expect(logger.warn).toHaveBeenCalledTimes(1);
    });

    it('rejects malformed URL placeholders without throwing', () => {
      const service = new EmailTemplatesService({} as never);
      expect(
        service.renderTemplate('welcome', {
          name: 'A',
          schoolName: 'School',
          loginUrl: 'not a URL',
        }),
      ).not.toContain('not a URL');
    });

    it('honors a current ledger grant when no channel opt-out exists', async () => {
      const prisma = {
        $queryRaw: jest
          .fn()
          .mockResolvedValue([{ user_id: 'user-a', revoked_at: null }]),
        message_opt_ins: { findMany: jest.fn().mockResolvedValue([]) },
      };
      await expect(
        dropExplicitSmsOptOuts(prisma as never, 'tenant-a', [
          { phone: '+254700000001', userId: 'user-a' },
        ]),
      ).resolves.toEqual([{ phone: '+254700000001' }]);
    });

    it('returns immediately when a scoped audience has no enrolments', async () => {
      const prisma = {
        student_enrollments: {
          findMany: jest.fn().mockResolvedValue([]),
        },
      };
      await expect(
        loadScopedGuardianPhones(
          prisma as never,
          'tenant-a',
          { tenant_id: 'tenant-a' },
          'routine',
        ),
      ).resolves.toEqual([]);
    });

    it('returns no recipients when enrolled students have no guardian links', async () => {
      const prisma = {
        student_enrollments: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce([
              { id: 'enrolment-a', student_id: 'student-a' },
            ]),
        },
        student_guardians: { findMany: jest.fn().mockResolvedValue([]) },
      };
      await expect(
        loadScopedGuardianPhones(
          prisma as never,
          'tenant-a',
          { tenant_id: 'tenant-a' },
          'routine',
        ),
      ).resolves.toEqual([]);
    });
  });
});
