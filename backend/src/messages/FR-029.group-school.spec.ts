/**
 * features/feature-31 FR-029 rule 5 at send and effect time, and the list page.
 * A real-route send cannot be used: the send capability is asked tenant-wide and
 * the stored grant source refuses a request that names no school.
 */
import {
  grantWorld,
  TENANT,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { groupsHiddenFromViewer } from './conversation-group-school.helper';
import { insertUnderSendAuthority } from './conversation-send-membership.helper';
import { notifyConversationRecipients } from './messages-send-suppression.helper';

const CREATOR = '30000000-0000-4000-8000-000000000001';
const STAYS = '30000000-0000-4000-8000-000000000011';
const MOVED = '30000000-0000-4000-8000-000000000012';
const GROUP = '60000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const SIBLING = '20000000-0000-4000-8000-000000000002';
const JOINED = new Date('2026-01-01T00:00:00Z');

function world() {
  const profile = (id: string, organization_id: string) => ({
    id,
    tenant_id: TENANT,
    organization_id,
    full_name: 'A person',
  });
  return grantWorld({
    profiles: [
      profile(CREATOR, SCHOOL),
      profile(STAYS, SCHOOL),
      profile(MOVED, SIBLING),
    ],
    conversations: [
      { id: GROUP, tenant_id: TENANT, type: 'group', created_by: CREATOR },
    ],
    conversation_participants: [CREATOR, STAYS, MOVED].map((user_id) => ({
      id: `member-${user_id}`,
      tenant_id: TENANT,
      conversation_id: GROUP,
      user_id,
      joined_at: JOINED,
      created_at: JOINED,
      left_at: null,
      conversations: { type: 'group', created_by: CREATOR },
    })),
  });
}

describe('FR-029 rule 5 at send and effect time', () => {
  it('refuses inside the send transaction a sender who is no longer in the school', async () => {
    const built = world();
    await expect(
      insertUnderSendAuthority(
        built.db as never,
        {
          conversationId: GROUP,
          senderId: MOVED,
          tenantId: TENANT,
          covered: new Set([CREATOR, STAYS]),
        },
        () => Promise.resolve('row'),
      ),
    ).rejects.toMatchObject({
      message: 'You are not a participant of this conversation',
    });
  });

  it('pushes nothing to a member who is no longer in the school', async () => {
    const built = world();
    const sendNotification = jest.fn().mockResolvedValue('sent');
    await notifyConversationRecipients(
      built.db as never,
      { sendNotification },
      {
        conversationId: GROUP,
        senderId: CREATOR,
        tenantId: TENANT,
        content: 'Staff meeting',
        sentAt: new Date(),
      },
      new Set(),
    );
    expect(
      sendNotification.mock.calls.map(([n]: [{ userId: string }]) => n.userId),
    ).toEqual([STAYS]);
  });

  it('hides a group of another school from a viewer list page', async () => {
    const built = world();
    const page = [{ id: GROUP, type: 'group', created_by: CREATOR }];
    const hidden = (viewer: string) =>
      groupsHiddenFromViewer(built.db as never, TENANT, viewer, page);
    expect([...(await hidden(MOVED))]).toEqual([GROUP]);
    expect([...(await hidden(STAYS))]).toEqual([]);
  });
});
