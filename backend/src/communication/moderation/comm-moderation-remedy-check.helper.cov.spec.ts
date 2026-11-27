import { recheckRemedy } from './comm-moderation-remedy-check.helper';

const found = {
  report: { id: 'r', purpose: 'p', reason_code: 'c', evidence_digest: 'd' },
  parties: { reporterId: 'rep', senderId: 'sender' },
  target: { conversationId: 'conv', messageId: 'msg' },
  steps: [],
};

describe('moderation remedy recheck', () => {
  it('does not restore a participant who has left', async () => {
    const tx = {
      conversation_participants: {
        findFirst: jest.fn().mockResolvedValue({ left_at: new Date() }),
      },
    };
    await expect(
      recheckRemedy(
        tx as never,
        'tenant-1',
        found,
        {
          kind: 'participant_access',
          target_ref: 'sender',
        } as never,
        new Date(),
      ),
    ).resolves.toBe('not_restored_access_revoked');
  });

  it('does not restore a recipient who is blocked by the sender', async () => {
    const tx = {
      conversation_participants: {
        findFirst: jest.fn().mockResolvedValue({ left_at: null }),
      },
      comm_user_blocks: {
        findFirst: jest.fn().mockResolvedValue({ id: 'block' }),
      },
    };
    await expect(
      recheckRemedy(
        tx as never,
        'tenant-1',
        found,
        {
          kind: 'message_visibility',
          target_ref: 'reader',
        } as never,
        new Date(),
      ),
    ).resolves.toBe('not_restored_access_revoked');
    expect(tx.comm_user_blocks.findFirst.mock.calls[0][0].where.tenant_id).toBe(
      'tenant-1',
    );
  });

  it('does not restore a relationship whose guardian is not a user', async () => {
    const tx = {
      comm_recipient_relationships: {
        findFirst: jest.fn().mockResolvedValue({
          person_ref: 'g',
          purpose: 'fees',
          state: 'active',
          effective_from: new Date('2020-01-01'),
          effective_to: null,
        }),
      },
      guardians: { findFirst: jest.fn().mockResolvedValue({ user_id: null }) },
    };
    await expect(
      recheckRemedy(
        tx as never,
        'tenant-1',
        found,
        {
          kind: 'recipient_relationship',
          target_ref: 'link',
          purpose: 'fees',
        } as never,
        new Date('2026-01-01'),
      ),
    ).resolves.toBe('not_restored_not_in_case');
  });
});
