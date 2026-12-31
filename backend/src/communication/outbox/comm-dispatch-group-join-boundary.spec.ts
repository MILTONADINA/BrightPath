import type { PrismaService } from '../../prisma/prisma.service';
import { currentDispatchAuthority } from './comm-dispatch-effect-authority.helper';
import type { ClaimedOutboxRow } from './comm-outbox-recheck.helper';

// features/feature-31 FR-029 rule 2 at effect time: a queued delivery of a group
// message never reaches a member who joined after the message was sent.

const SENT_AT = new Date('2026-12-01T10:00:00.000Z');
const BEFORE = new Date('2026-12-01T09:00:00.000Z');
const AFTER = new Date('2026-12-01T11:00:00.000Z');

const row = {
  recipient_operation_id: 'op-1',
  recipient_relationship_id: 'rel-1',
  message_id: 'comm-1',
  tenant_id: 't-1',
  organization_id: 's-1',
  enqueued_by: 'sender',
  purpose: 'general',
} as Partial<ClaimedOutboxRow> as ClaimedOutboxRow;

function authorityFor(type: string, joinedAt: Date): Promise<boolean> {
  const prisma = {
    comm_messages: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'comm-1',
        audience_ref: 'aud-1',
        intent_id: 'intent-1',
        body_sanitized: 'Meeting at noon',
      }),
    },
    comm_dispatch_audiences: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'aud-1',
        conversation_id: 'c-1',
        organization_id: 's-1',
        purpose: 'general',
        locale: 'en',
      }),
    },
    conversation_messages: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'comm-1',
        content: 'Meeting at noon',
        conversation_id: 'c-1',
        created_at: SENT_AT,
      }),
    },
    conversation_participants: {
      findFirst: jest.fn(({ where }: { where: { user_id: string } }) =>
        Promise.resolve(
          where.user_id === 'sender'
            ? { id: 'p-sender' }
            : {
                id: 'p-guardian',
                joined_at: joinedAt,
                created_at: joinedAt,
                conversations: { type, created_by: 'sender' },
              },
        ),
      ),
    },
    profiles: {
      findMany: jest.fn().mockResolvedValue([
        { id: 'sender', organization_id: 's-1' },
        { id: 'guardian', organization_id: 's-1' },
      ]),
    },
    communication_language_activations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'lang-1' }),
    },
    comm_moderation_restrictions: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    comm_moderation_steps: { findMany: jest.fn().mockResolvedValue([]) },
    comm_recipient_relationships: {
      findFirst: jest.fn().mockResolvedValue({ person_ref: 'g-1' }),
    },
    guardians: {
      findFirst: jest.fn().mockResolvedValue({ user_id: 'guardian' }),
    },
    comm_recipient_operations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'op-1' }),
    },
  };
  const grants = { isGranted: () => Promise.resolve(true) };
  return currentDispatchAuthority(
    prisma as Partial<PrismaService> as PrismaService,
    grants,
    row,
  );
}

describe('BP-MESSAGE-GROUP-001 FR-029 rule 2: queued delivery and the join boundary', () => {
  it('refuses delivery to a group member who joined after the message', async () => {
    await expect(authorityFor('group', AFTER)).resolves.toBe(false);
  });

  it('delivers to a group member who had joined when it was sent', async () => {
    await expect(authorityFor('group', BEFORE)).resolves.toBe(true);
  });

  it('leaves a conversation that is not a group as it was', async () => {
    await expect(authorityFor('direct', AFTER)).resolves.toBe(true);
  });
});
