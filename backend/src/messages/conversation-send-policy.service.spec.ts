import { staffedAt } from '../teacher/teaching-assignee.spec-helper';
import { ForbiddenException } from '@nestjs/common';
import { CommunicationSettingsService } from '../communication/communication-settings.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConversationSendPolicyService } from './conversation-send-policy.service';

describe('ConversationSendPolicyService', () => {
  let senderRows: Array<{ role: string; organization_id: string | null }>;
  let recipientRows: Array<{ user_id: string; role: string }>;
  let relationshipRows: Array<{
    id: string;
    full_name: string;
    organization_id: string;
  }>;
  let dailyRows: Array<{ count: number }>;
  let prisma: {
    user_roles: { findMany: jest.Mock };
    communication_role_permissions: { findMany: jest.Mock };
    conversation_participants: { findMany: jest.Mock };
    conversations: { findFirst: jest.Mock };
    profiles: { findMany: jest.Mock };
    comm_user_blocks: { findMany: jest.Mock };
    comm_moderation_restrictions: { findMany: jest.Mock };
    $queryRaw: jest.Mock;
  };
  let settings: { getSettings: jest.Mock };
  let service: ConversationSendPolicyService;

  beforeEach(() => {
    senderRows = [{ role: 'admin', organization_id: null }];
    recipientRows = [{ user_id: 'recipient-1', role: 'teacher' }];
    relationshipRows = [];
    dailyRows = [{ count: 1 }];
    prisma = {
      user_roles: {
        findMany: jest.fn(async ({ where }) =>
          typeof where.user_id === 'string' ? senderRows : recipientRows,
        ),
      },
      communication_role_permissions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      conversation_participants: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'participant-1', user_id: 'recipient-1' }]),
      },
      // Read only when a send has more than one recipient.
      conversations: {
        findFirst: jest.fn().mockResolvedValue({ type: 'group' }),
      },
      // Every addressed account belongs to this tenant.
      profiles: {
        findMany: jest.fn(async ({ where }) =>
          where.id.in.map((id: string) => ({ id })),
        ),
      },
      // FR-001: no active block between the sender and the recipient.
      comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
      // FR-010: no conversation_send moderation restriction is in force.
      comm_moderation_restrictions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      $queryRaw: jest.fn(async (query: { strings?: readonly string[] }) => {
        const sql = query.strings?.join(' ') ?? '';
        return sql.includes('INSERT INTO public.rate_limit')
          ? dailyRows
          : relationshipRows;
      }),
    };
    // The teacher is employed at school-a (Feature 31 FR-001).
    staffedAt(prisma, 'school-a');
    settings = {
      getSettings: jest.fn().mockResolvedValue({
        parents_can_message_teachers: true,
        parents_can_message_principal: true,
        teachers_can_message_parents: true,
      }),
    };
    service = new ConversationSendPolicyService(
      prisma as unknown as PrismaService,
      settings as unknown as CommunicationSettingsService,
      // FR-024: these cases exercise the checks after a granted capability.
      { isGranted: () => Promise.resolve(true) },
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('denies a conversation alias when the in-app matrix denies the sender role', async () => {
    senderRows = [{ role: 'parent', organization_id: 'school-a' }];
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      {
        role: 'parent',
        channel: ' In_App ',
        can_send: false,
        can_broadcast: false,
        requires_approval: false,
        daily_limit: null,
      },
    ]);

    await expect(
      service.assertCanSend('conversation-1', 'parent-1', 'tenant-1'),
    ).rejects.toThrow('not permitted to send messages');
    expect(prisma.communication_role_permissions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 'tenant-1' },
        select: expect.objectContaining({ channel: true }),
      }),
    );
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('combines every equivalent legacy row before conversation approval and quota enforcement', async () => {
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      {
        role: 'admin',
        channel: 'in_app',
        can_send: true,
        can_broadcast: true,
        requires_approval: true,
        daily_limit: 1,
      },
      {
        role: ' SCHOOL_ADMIN ',
        channel: ' In_App ',
        can_send: true,
        can_broadcast: true,
        requires_approval: false,
        daily_limit: null,
      },
    ]);

    await expect(
      service.assertCanSend('conversation-1', 'admin-1', 'tenant-1'),
    ).resolves.toEqual(new Set());
    expect(prisma.communication_role_permissions.findMany).toHaveBeenCalledWith(
      {
        where: { tenant_id: 'tenant-1' },
        select: {
          role: true,
          channel: true,
          can_send: true,
          can_broadcast: true,
          requires_approval: true,
          daily_limit: true,
        },
      },
    );
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('denies an unrelated teacher even when client-created membership exists', async () => {
    senderRows = [{ role: 'parent', organization_id: 'school-a' }];
    recipientRows = [{ user_id: 'recipient-1', role: 'teacher' }];
    relationshipRows = [];

    await expect(
      service.assertCanSend('conversation-1', 'parent-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('preserves an exact parent-to-assigned-teacher relationship and its same-row school scope', async () => {
    senderRows = [
      { role: 'parent', organization_id: 'school-a' },
      { role: 'student', organization_id: 'school-b' },
    ];
    recipientRows = [{ user_id: 'recipient-1', role: 'teacher' }];
    relationshipRows = [
      {
        id: 'recipient-1',
        full_name: 'Assigned Teacher',
        organization_id: 'school-a',
      },
    ];

    await expect(
      service.assertCanSend('conversation-1', 'parent-1', 'tenant-1'),
    ).resolves.toEqual(new Set());
    const relationshipQuery = prisma.$queryRaw.mock.calls
      .map(([query]) => query)
      .find(
        (query: { strings?: readonly string[] }) =>
          !(query.strings?.join(' ') ?? '').includes(
            'INSERT INTO public.rate_limit',
          ),
      );
    expect(relationshipQuery.values).toContain('school-a');
    expect(relationshipQuery.values).not.toContain('school-b');
    expect(relationshipQuery.values).toContain('recipient-1');
  });

  it('enforces the saved parent-to-teacher policy before accepting a related recipient', async () => {
    senderRows = [{ role: 'parent', organization_id: 'school-a' }];
    recipientRows = [{ user_id: 'recipient-1', role: 'teacher' }];
    relationshipRows = [
      {
        id: 'recipient-1',
        full_name: 'Assigned Teacher',
        organization_id: 'school-a',
      },
    ];
    settings.getSettings.mockResolvedValue({
      parents_can_message_teachers: false,
      parents_can_message_principal: true,
      teachers_can_message_parents: true,
    });

    await expect(
      service.assertCanSend('conversation-1', 'parent-1', 'tenant-1'),
    ).rejects.toThrow('Parent-to-teacher messaging is disabled');
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('enforces approval-required governance on the shared pre-write path', async () => {
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      {
        role: 'admin',
        channel: 'in_app',
        can_send: true,
        can_broadcast: true,
        requires_approval: true,
        daily_limit: null,
      },
    ]);

    await expect(
      service.assertCanSend('conversation-1', 'admin-1', 'tenant-1'),
    ).rejects.toThrow('requires approval');
  });

  it('atomically refuses a configured daily limit with no remaining slot', async () => {
    dailyRows = [];
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      {
        role: 'admin',
        channel: 'in_app',
        can_send: true,
        can_broadcast: true,
        requires_approval: false,
        daily_limit: 1,
      },
    ]);

    await expect(
      service.assertCanSend('conversation-1', 'admin-1', 'tenant-1'),
    ).rejects.toMatchObject({ status: 429 });
  });

  it('preserves legacy direct messaging for an independent staff role when the matrix is unconfigured', async () => {
    senderRows = [{ role: 'nurse', organization_id: 'school-a' }];
    recipientRows = [{ user_id: 'recipient-1', role: 'parent' }];

    await expect(
      service.assertCanSend('conversation-1', 'nurse-1', 'tenant-1'),
    ).resolves.toEqual(new Set());
    expect(settings.getSettings).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('keeps assigned class_teacher policy parity when only teacher is denied', async () => {
    senderRows = [{ role: 'class_teacher', organization_id: 'school-a' }];
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      {
        role: 'teacher',
        channel: 'in_app',
        can_send: false,
        can_broadcast: false,
        requires_approval: false,
        daily_limit: null,
      },
    ]);

    await expect(
      service.assertCanSend('conversation-1', 'class-teacher-1', 'tenant-1'),
    ).resolves.toEqual(new Set());
  });

  it('does not let a secondary parent role erase independent staff messaging reachability', async () => {
    senderRows = [
      { role: 'parent', organization_id: 'school-a' },
      { role: 'nurse', organization_id: 'school-a' },
    ];
    recipientRows = [{ user_id: 'recipient-1', role: 'teacher' }];
    relationshipRows = [];

    await expect(
      service.assertCanSend('conversation-1', 'nurse-parent-1', 'tenant-1'),
    ).resolves.toEqual(new Set());
    expect(settings.getSettings).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('checks prospective participants without consuming a daily send slot', async () => {
    prisma.communication_role_permissions.findMany.mockResolvedValue([
      {
        role: 'admin',
        channel: 'in_app',
        can_send: true,
        can_broadcast: true,
        requires_approval: false,
        daily_limit: 1,
      },
    ]);

    await expect(
      service.assertCanStartConversation(
        ['recipient-1'],
        'admin-1',
        'tenant-1',
      ),
    ).resolves.toBeUndefined();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('FR-001 US-09.1: a block in a group suppresses that recipient only and the send proceeds', async () => {
    prisma.conversation_participants.findMany.mockResolvedValue([
      { id: 'participant-1', user_id: 'recipient-1' },
      { id: 'participant-2', user_id: 'recipient-2' },
    ]);
    recipientRows = [
      { user_id: 'recipient-1', role: 'teacher' },
      { user_id: 'recipient-2', role: 'teacher' },
    ];
    prisma.comm_user_blocks.findMany.mockResolvedValue([
      { blocker_id: 'recipient-1', blockee_id: 'sender-1' },
    ]);

    const suppressed = await service.assertCanSend(
      'conversation-1',
      'sender-1',
      'tenant-1',
    );

    expect([...suppressed]).toEqual(['recipient-1']);
  });

  it('BP-COMMS-BLOCK-AC-001: refuses a send to a recipient the sender blocks, before any slot is claimed', async () => {
    prisma.comm_user_blocks.findMany.mockResolvedValue([
      { blocker_id: 'sender-1', blockee_id: 'recipient-1' },
    ]);

    await expect(
      service.assertCanSend('conversation-1', 'sender-1', 'tenant-1'),
    ).rejects.toThrow('MESSAGE_RECIPIENT_UNAVAILABLE');
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it.each([
    ['a guardian to another guardian', 'parent'],
    ['a guardian to unlinked staff', 'principal'],
  ])('FR-027: refuses %s', async (_label, recipient) => {
    senderRows = [{ role: 'parent', organization_id: 'school-a' }];
    recipientRows = [{ user_id: 'recipient-1', role: recipient }];

    await expect(
      service.assertCanSend('conversation-1', 'sender-1', 'tenant-1'),
    ).rejects.toThrow('outside your authorized school relationship');
  });

  it.each([
    ['a student sender', 'student', ['teacher']],
    ['a student recipient', 'admin', ['student']],
    ['a recipient with no live role', 'admin', []],
    ['a recipient whose only role label is unknown', 'admin', ['former']],
  ])(
    'FR-027: refuses %s before any slot is claimed',
    async (_label, sender, roles) => {
      senderRows = [{ role: sender, organization_id: 'school-a' }];
      recipientRows = roles.map((role) => ({ user_id: 'recipient-1', role }));

      await expect(
        service.assertCanSend('conversation-1', 'sender-1', 'tenant-1'),
      ).rejects.toThrow('MESSAGE_RECIPIENT_UNAVAILABLE');
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    },
  );
});
