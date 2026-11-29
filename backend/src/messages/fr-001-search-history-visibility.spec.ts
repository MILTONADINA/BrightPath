import { listAuthorizedRelationshipConversationRecipientIds } from './conversation-recipient-directory.helper';
import { ConversationMessageVersionsService } from './conversation-message-versions.service';
import { MessagesInboxQueryService } from './messages-inbox-query.service';
import {
  countUnreadConversationMessages,
  listConversationPage,
} from './messages-conversation-list-page.helper';
import {
  hiddenCounterpartIds,
  VISIBILITY_LOOKUP_CAP,
  visibleConversationHistoryWhere,
} from './message-visibility.helper';

jest.mock('./conversation-recipient-directory.helper', () => ({
  listAuthorizedRelationshipConversationRecipientIds: jest.fn(),
}));

/**
 * features/feature-09 FR-001, scenario BP-BLUEPRINT-0284-R03-AC-001: after a block or a
 * guardian relationship revocation, search and historical reload return only data the
 * viewer may currently see, and no hit count of hidden data.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const VIEWER = '22222222-2222-4222-8222-222222222222';
const BLOCKED = '33333333-3333-4333-8333-333333333333';
const TEACHER = '44444444-4444-4444-8444-444444444444';
const CONV = '55555555-5555-4555-8555-555555555555';

const authorized =
  listAuthorizedRelationshipConversationRecipientIds as jest.Mock;

function prismaWith(opts: {
  blocks?: Array<{ blocker_id: string; blockee_id: string }>;
  viewerRoles?: string[];
  candidateRoles?: Array<{ user_id: string; role: string }>;
  participants?: string[];
  senders?: string[];
}) {
  return {
    comm_user_blocks: {
      findMany: jest.fn().mockResolvedValue(opts.blocks ?? []),
    },
    user_roles: {
      findMany: jest.fn(async ({ where }: { where: { user_id: unknown } }) =>
        typeof where.user_id === 'string'
          ? (opts.viewerRoles ?? ['admin']).map((role) => ({
              role,
              organization_id: null,
            }))
          : (opts.candidateRoles ?? []),
      ),
    },
    conversation_participants: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          (opts.participants ?? []).map((user_id) => ({ user_id })),
        ),
    },
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    messages: {
      findMany: jest.fn(async (args: { distinct?: string[] }) =>
        args.distinct
          ? (opts.senders ?? []).map((sender_id) => ({ sender_id }))
          : [],
      ),
    },
    message_recipients: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    conversation_messages: { findFirst: jest.fn() },
  };
}

beforeEach(() => authorized.mockReset().mockResolvedValue([]));

describe('FR-001 hidden counterparts', () => {
  it('hides a counterpart in an active block in either direction', async () => {
    const prisma = prismaWith({
      blocks: [
        { blocker_id: VIEWER, blockee_id: BLOCKED },
        { blocker_id: TEACHER, blockee_id: VIEWER },
      ],
    });
    const result = await hiddenCounterpartIds(
      prisma as never,
      TENANT,
      VIEWER,
      [],
    );
    expect(result.complete).toBe(true);
    expect(result.hidden.sort()).toEqual([BLOCKED, TEACHER].sort());
    expect(prisma.comm_user_blocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: TENANT, state: 'active' }),
      }),
    );
  });

  it('hides an educator after the guardian relationship no longer authorizes them', async () => {
    const prisma = prismaWith({
      viewerRoles: ['parent'],
      candidateRoles: [{ user_id: TEACHER, role: 'teacher' }],
    });
    authorized.mockResolvedValue([]);
    const result = await hiddenCounterpartIds(prisma as never, TENANT, VIEWER, [
      TEACHER,
    ]);
    expect(result.hidden).toEqual([TEACHER]);
    expect(authorized).toHaveBeenCalledWith(prisma, TENANT, VIEWER, [TEACHER]);
  });

  it('keeps an educator the current relationship still authorizes', async () => {
    const prisma = prismaWith({
      viewerRoles: ['parent'],
      candidateRoles: [{ user_id: TEACHER, role: 'teacher' }],
    });
    authorized.mockResolvedValue([TEACHER]);
    const result = await hiddenCounterpartIds(prisma as never, TENANT, VIEWER, [
      TEACHER,
    ]);
    expect(result.hidden).toEqual([]);
  });

  it('reports an overflowing block lookup as incomplete', async () => {
    const blocks = Array.from(
      { length: VISIBILITY_LOOKUP_CAP + 1 },
      (_, i) => ({
        blocker_id: VIEWER,
        blockee_id: `id-${i}`,
      }),
    );
    const result = await hiddenCounterpartIds(
      prismaWith({ blocks }) as never,
      TENANT,
      VIEWER,
      [],
    );
    expect(result.complete).toBe(false);
  });
});

describe('FR-001 historical reload', () => {
  it('excludes suppressed messages and hidden senders before the page cap', async () => {
    const prisma = prismaWith({
      blocks: [{ blocker_id: VIEWER, blockee_id: BLOCKED }],
      participants: [VIEWER, BLOCKED],
    });
    const where = await visibleConversationHistoryWhere(
      prisma as never,
      TENANT,
      CONV,
      VIEWER,
    );
    expect(where).toEqual({
      suppressions: { none: { recipient_id: VIEWER } },
      sender_id: { notIn: [BLOCKED] },
    });
    expect(prisma.conversation_participants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { conversation_id: CONV, tenant_id: TENANT },
      }),
    );
  });

  it('matches nothing when visibility cannot be decided', async () => {
    const participants = Array.from(
      { length: VISIBILITY_LOOKUP_CAP + 1 },
      (_, i) => `p-${i}`,
    );
    const where = await visibleConversationHistoryWhere(
      prismaWith({ participants }) as never,
      TENANT,
      CONV,
      VIEWER,
    );
    expect(where).toEqual({ id: { in: [] } });
  });

  it('never shows version history to anyone but the sender', async () => {
    const prisma = prismaWith({});
    prisma.conversation_messages.findFirst.mockResolvedValue({
      sender_id: BLOCKED,
    });
    const service = new ConversationMessageVersionsService(prisma as never);
    await expect(
      service.listVersions('m-1', VIEWER, TENANT, {} as never),
    ).rejects.toThrow('Only the sender can read this message history');
  });
});

describe('FR-001 legacy inbox search and unread count', () => {
  it('filters hidden senders inside the capped search query', async () => {
    const prisma = prismaWith({
      blocks: [{ blocker_id: BLOCKED, blockee_id: VIEWER }],
      senders: [BLOCKED],
    });
    const service = new MessagesInboxQueryService(prisma as never);
    const result = await service.search(VIEWER, 'fees');
    expect(Array.isArray(result)).toBe(true);
    const mainCall = prisma.messages.findMany.mock.calls.find(
      ([args]) => !(args as { distinct?: unknown }).distinct,
    )?.[0] as { where: unknown; take: number };
    expect(mainCall.take).toBeLessThanOrEqual(100);
    expect(JSON.stringify(mainCall.where)).toContain(
      JSON.stringify({ notIn: [BLOCKED] }),
    );
  });

  it('does not count a hidden sender in the unread badge', async () => {
    const prisma = prismaWith({
      blocks: [{ blocker_id: VIEWER, blockee_id: BLOCKED }],
      senders: [BLOCKED],
    });
    const service = new MessagesInboxQueryService(prisma as never);
    await service.unreadCount(VIEWER);
    expect(prisma.message_recipients.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: TENANT,
        recipient_id: VIEWER,
        messages: { sender_id: { notIn: [BLOCKED] } },
      }),
    });
  });

  it('returns no results and no count when the candidate lookup overflows', async () => {
    const senders = Array.from(
      { length: VISIBILITY_LOOKUP_CAP + 1 },
      (_, i) => `s-${i}`,
    );
    const prisma = prismaWith({ senders });
    const service = new MessagesInboxQueryService(prisma as never);
    await expect(service.search(VIEWER, 'fees')).resolves.toEqual([]);
    await expect(service.unreadCount(VIEWER)).resolves.toEqual({ count: 0 });
    expect(prisma.message_recipients.count).not.toHaveBeenCalled();
  });
});

/**
 * Round-9 open item closed: conversation list previews and conversation unread counts
 * apply the relationship check as well as blocks, with the same fail-closed bound.
 */
describe('FR-001 conversation list previews and unread counts', () => {
  const OTHER = '66666666-6666-4666-8666-666666666666';

  function listPrisma(opts: {
    members?: string[];
    unreadBySender?: Array<{ sender_id: string; unread: number }>;
    unreadByConversation?: Array<{ conversation_id: string; unread: number }>;
  }) {
    const base = prismaWith({
      viewerRoles: ['parent'],
      candidateRoles: [
        { user_id: TEACHER, role: 'teacher' },
        { user_id: OTHER, role: 'teacher' },
      ],
    });
    const page = [
      {
        id: CONV,
        type: 'direct',
        title: null,
        conversation_participants: [],
        last_message_at: null,
        created_at: new Date('2026-11-01T00:00:00Z'),
      },
    ];
    return {
      ...base,
      conversation_participants: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            (opts.members ?? []).map((user_id) => ({ user_id })),
          ),
      },
      conversations: {
        findMany: jest.fn(async (args: { select?: unknown }) =>
          args.select
            ? [
                {
                  id: CONV,
                  conversation_messages: [
                    { id: 'm-visible', sender_id: OTHER },
                  ],
                },
              ]
            : page,
        ),
        count: jest.fn().mockResolvedValue(1),
      },
      $queryRaw: jest.fn(async (strings: TemplateStringsArray) =>
        strings.join('').includes('GROUP BY cm.sender_id')
          ? (opts.unreadBySender ?? [])
          : (opts.unreadByConversation ?? []),
      ),
      comm_moderation_restrictions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      // FR-016: no report, so no restored version is projected.
      comm_message_reports: { findMany: jest.fn().mockResolvedValue([]) },
      comm_moderation_steps: { findMany: jest.fn().mockResolvedValue([]) },
    };
  }

  const projector = {
    toMessageResponse: jest.fn(
      async (m: { id: string }, _t: string, moderated?: boolean) => ({
        id: m.id,
        moderated: moderated === true,
      }),
    ),
  };

  it('drops a sender the relationship no longer authorizes from the unread badge', async () => {
    authorized.mockResolvedValue([OTHER]);
    const prisma = listPrisma({
      unreadBySender: [
        { sender_id: TEACHER, unread: 3 },
        { sender_id: OTHER, unread: 2 },
      ],
    });
    await expect(
      countUnreadConversationMessages(prisma as never, VIEWER, TENANT),
    ).resolves.toEqual({ count: 2 });
  });

  it('counts zero when the distinct unread senders overflow the bound', async () => {
    const unreadBySender = Array.from(
      { length: VISIBILITY_LOOKUP_CAP + 1 },
      (_, i) => ({ sender_id: `s-${i}`, unread: 1 }),
    );
    const prisma = listPrisma({ unreadBySender });
    await expect(
      countUnreadConversationMessages(prisma as never, VIEWER, TENANT),
    ).resolves.toEqual({ count: 0 });
    expect(prisma.comm_user_blocks.findMany).not.toHaveBeenCalled();
  });

  it('filters previews and unread counts by the relationship check', async () => {
    authorized.mockResolvedValue([OTHER]);
    const prisma = listPrisma({
      members: [TEACHER, OTHER],
      unreadByConversation: [{ conversation_id: CONV, unread: 4 }],
    });
    const result = await listConversationPage(
      prisma as never,
      projector as never,
      VIEWER,
      TENANT,
      {},
    );
    const previewCall = prisma.conversations.findMany.mock.calls.find(
      ([args]) => (args as { select?: unknown }).select,
    )?.[0];
    expect(JSON.stringify(previewCall)).toContain(
      JSON.stringify({ notIn: [TEACHER] }),
    );
    const unreadCall = prisma.$queryRaw.mock.calls[0] as unknown[];
    expect(unreadCall.slice(1)).toContainEqual([TEACHER]);
    expect(result.data[0].unreadCount).toBe(4);
    expect(result.data[0].lastMessage).toEqual({
      id: 'm-visible',
      moderated: false,
    });
  });

  it('shows no preview and no count when the member lookup overflows', async () => {
    const members = Array.from(
      { length: VISIBILITY_LOOKUP_CAP + 1 },
      (_, i) => `u-${i}`,
    );
    const prisma = listPrisma({ members });
    const result = await listConversationPage(
      prisma as never,
      projector as never,
      VIEWER,
      TENANT,
      {},
    );
    expect(prisma.conversations.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(result.data[0].lastMessage).toBeNull();
    expect(result.data[0].unreadCount).toBe(0);
  });
});
