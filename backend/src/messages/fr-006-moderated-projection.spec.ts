import {
  MessagesConversationsService,
  MODERATED_CONTENT_TYPE,
} from './messages-conversations.service';
import { moderatedMessageIds } from './message-visibility.helper';
import { RESTRICTION_ENFORCE_CAP } from '../communication/moderation/comm-moderation-restriction-enforce.helper';

/**
 * features/feature-09 FR-006 (BP-COMMS-MESSAGE-LIFECYCLE-AC-001). A message under a
 * message-scope moderation restriction in force is shown to every reader only as the
 * permitted projection: no body, no attachment capability, the 'moderated' marker. The
 * stored content and its versions are never changed or deleted, and lifting the
 * restriction (expiry or a later restoration) restores the ordinary view.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const VIEWER = '22222222-2222-4222-8222-222222222222';
const AUTHOR = '33333333-3333-4333-8333-333333333333';
const CONV = '44444444-4444-4444-8444-444444444444';
const REPORT = '55555555-5555-4555-8555-555555555555';
const HELD = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
const FREE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
const RESTRICTION_STEP = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1';
const RESTORATION_STEP = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2';

function message(id: string, content: string) {
  return {
    id,
    conversation_id: CONV,
    sender_id: AUTHOR,
    content,
    message_type: 'text',
    attachments: { url: `https://files.invalid/${id}` },
    is_edited: false,
    created_at: new Date('2026-11-10T10:00:00Z'),
  };
}

function prismaFor(opts: {
  restrictions?: Array<Record<string, unknown>>;
  steps?: Array<Record<string, unknown>>;
}) {
  const restrictions = opts.restrictions ?? [];
  return {
    conversation_participants: {
      findFirst: jest.fn().mockResolvedValue({ user_id: VIEWER }),
      findMany: jest.fn().mockResolvedValue([{ user_id: AUTHOR }]),
    },
    comm_user_blocks: { findMany: jest.fn().mockResolvedValue([]) },
    user_roles: { findMany: jest.fn().mockResolvedValue([]) },
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    conversation_messages: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          message(HELD, 'hostile <b>text</b>'),
          message(FREE, 'ordinary'),
        ]),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    conversation_message_versions: { deleteMany: jest.fn() },
    comm_moderation_restrictions: {
      findMany: jest.fn(
        async ({ where }: { where: { message_id: { in: string[] } } }) =>
          restrictions.filter((r) =>
            where.message_id.in.includes(r.message_id as string),
          ),
      ),
    },
    comm_moderation_steps: {
      findMany: jest.fn().mockResolvedValue(opts.steps ?? []),
    },
    // FR-016: no report, so no restored version is projected.
    comm_message_reports: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

const RESTRICTION = {
  report_id: REPORT,
  step_id: RESTRICTION_STEP,
  message_id: HELD,
};

const storage = { createSignedUrl: jest.fn() };

describe('FR-006 moderated projection', () => {
  it('withholds body and attachment of a restricted message and marks it moderated', async () => {
    const prisma = prismaFor({
      restrictions: [RESTRICTION],
      steps: [
        {
          id: RESTRICTION_STEP,
          report_id: REPORT,
          seq: 3,
          kind: 'RESTRICTION',
        },
      ],
    });
    const service = new MessagesConversationsService(
      prisma as never,
      storage as never,
    );
    const page = await service.listMessages(
      { conversationId: CONV } as never,
      VIEWER,
      TENANT,
    );
    const held = page.data.find((m) => m.id === HELD);
    const free = page.data.find((m) => m.id === FREE);
    expect(held).toEqual(
      expect.objectContaining({
        content: '',
        contentType: MODERATED_CONTENT_TYPE,
        attachmentUrl: null,
      }),
    );
    expect(JSON.stringify(held)).not.toContain('hostile');
    expect(free).toEqual(
      expect.objectContaining({ content: 'ordinary', contentType: 'text' }),
    );
  });

  it('never changes or deletes the stored message or its versions', async () => {
    const prisma = prismaFor({
      restrictions: [RESTRICTION],
      steps: [
        {
          id: RESTRICTION_STEP,
          report_id: REPORT,
          seq: 3,
          kind: 'RESTRICTION',
        },
      ],
    });
    const service = new MessagesConversationsService(
      prisma as never,
      storage as never,
    );
    await service.listMessages(
      { conversationId: CONV } as never,
      VIEWER,
      TENANT,
    );
    expect(prisma.conversation_messages.update).not.toHaveBeenCalled();
    expect(prisma.conversation_messages.delete).not.toHaveBeenCalled();
    expect(prisma.conversation_messages.deleteMany).not.toHaveBeenCalled();
    expect(
      prisma.conversation_message_versions.deleteMany,
    ).not.toHaveBeenCalled();
  });

  it('asks only for restrictions in force now, tenant-predicated and bounded', async () => {
    const prisma = prismaFor({});
    const now = new Date('2026-11-12T00:00:00Z');
    await moderatedMessageIds(prisma as never, TENANT, [HELD, FREE], now);
    expect(prisma.comm_moderation_restrictions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          scope: 'message',
          starts_at: { lte: now },
          expires_at: { gt: now },
        }),
        take: RESTRICTION_ENFORCE_CAP + 1,
      }),
    );
  });

  it('restores the ordinary view after a later restoration', async () => {
    const prisma = prismaFor({
      restrictions: [RESTRICTION],
      steps: [
        {
          id: RESTRICTION_STEP,
          report_id: REPORT,
          seq: 3,
          kind: 'RESTRICTION',
        },
        {
          id: RESTORATION_STEP,
          report_id: REPORT,
          seq: 6,
          kind: 'RESTORATION',
        },
      ],
    });
    const ids = await moderatedMessageIds(prisma as never, TENANT, [HELD]);
    expect(ids.has(HELD)).toBe(false);
  });

  it('treats every message as moderated when the lookup overflows', async () => {
    const restrictions = Array.from(
      { length: RESTRICTION_ENFORCE_CAP + 1 },
      () => RESTRICTION,
    );
    const prisma = prismaFor({ restrictions });
    const ids = await moderatedMessageIds(prisma as never, TENANT, [
      HELD,
      FREE,
    ]);
    expect([...ids].sort()).toEqual([HELD, FREE].sort());
  });

  it('mints no attachment capability for a moderated message', async () => {
    const prisma = prismaFor({});
    const service = new MessagesConversationsService(
      prisma as never,
      storage as never,
    );
    const view = await service.toMessageResponse(
      { ...message(HELD, 'x'), attachments: { fileId: 'f-1' } },
      TENANT,
      true,
    );
    expect(view.attachmentUrl).toBeNull();
    expect(storage.createSignedUrl).not.toHaveBeenCalled();
  });
});
