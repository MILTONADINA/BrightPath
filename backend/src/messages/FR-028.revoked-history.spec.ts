/**
 * FR-028 (BP-MESSAGE-DIRECT-001; BP-BLUEPRINT-0284-R01-AC-001): after a guardian
 * relationship is revoked, search and historical conversation reload return only
 * currently allowed data and no hit count.
 */
jest.mock('./conversation-recipient-directory.helper', () => ({
  listAuthorizedRelationshipConversationRecipientIds: jest.fn(),
}));
import { ErrorCode } from '../common/errors/error-codes';
import { listAuthorizedRelationshipConversationRecipientIds } from './conversation-recipient-directory.helper';
import {
  conversationRelationshipsCurrent,
  revokedRelationshipCounterparts,
} from './conversation-relationship-current.helper';
import { currentlyAllowedSearchRows } from './messages-search-relationship.helper';
import { MessagesConversationsService } from './messages-conversations.service';

const authorized =
  listAuthorizedRelationshipConversationRecipientIds as jest.Mock;

/** Parent caller; teacher-a still related, teacher-b relationship revoked. */
function prisma() {
  return {
    user_roles: {
      findMany: jest.fn((args: { where: { user_id: unknown } }) =>
        typeof args.where.user_id === 'string'
          ? Promise.resolve([{ role: 'parent', organization_id: 'o1' }])
          : Promise.resolve([
              { user_id: 'teacher-a', role: 'teacher' },
              { user_id: 'teacher-b', role: 'teacher' },
            ]),
      ),
    },
    conversation_participants: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'p1', user_id: 'teacher-b' }]),
      findFirst: jest.fn().mockResolvedValue({ id: 'p0' }),
    },
  };
}

const message = (id: string, sender: string, recipients: string[]) => ({
  id,
  tenant_id: 't1',
  sender_id: sender,
  subject: 's',
  body: 'b',
  parent_message_id: null,
  created_at: new Date('2026-11-12T08:00:00Z'),
  users: null,
  message_recipients: recipients.map((r) => ({
    recipient_id: r,
    read_at: null,
    archived_at: null,
    users: null,
  })),
});

describe('FR-028 revoked relationship history', () => {
  beforeEach(() => authorized.mockResolvedValue(['teacher-a']));
  afterEach(() => jest.clearAllMocks());

  it('identifies the revoked relationship-bound counterpart', async () => {
    const revoked = await revokedRelationshipCounterparts(
      prisma() as never,
      't1',
      'parent',
      ['teacher-a', 'teacher-b'],
    );
    expect([...revoked]).toEqual(['teacher-b']);
  });

  it('search drops revoked hits and returns a bare list', async () => {
    const rows = [
      message('m1', 'teacher-a', ['parent']),
      message('m2', 'teacher-b', ['parent']),
      message('m3', 'parent', ['teacher-a', 'teacher-b']),
    ];
    const allowed = await currentlyAllowedSearchRows(
      prisma() as never,
      't1',
      'parent',
      rows,
    );
    expect(Array.isArray(allowed)).toBe(true);
    expect(allowed.map((m) => m.id)).toEqual(['m1', 'm3']);
    expect(allowed[1].message_recipients.map((r) => r.recipient_id)).toEqual([
      'teacher-a',
    ]);
  });

  it('conversation reload is refused when a participant relationship was revoked', async () => {
    expect(
      await conversationRelationshipsCurrent(
        prisma() as never,
        'c1',
        'parent',
        't1',
      ),
    ).toBe(false);
    const service = new MessagesConversationsService(
      prisma() as never,
      {} as never,
    );
    await expect(
      service.verifyCurrentReader('c1', 'parent', 't1'),
    ).rejects.toMatchObject({
      code: ErrorCode.OPERATION_NOT_PERMITTED,
    });
  });

  it('a caller without a relationship-bearing role keeps reachability', async () => {
    const p = prisma();
    p.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: null },
    ]);
    expect(
      await conversationRelationshipsCurrent(
        p as never,
        'c1',
        'principal',
        't1',
      ),
    ).toBe(true);
    expect(p.conversation_participants.findMany).not.toHaveBeenCalled();
  });
});
