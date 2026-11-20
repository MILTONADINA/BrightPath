import { ErrorCode } from '../../common/errors/error-codes';
import { assertAcceptedAttachments } from './message-attachment-accept.helper';
import { acceptOrReplay } from './message-audience-accept.helper';
import { toOperationView } from './message-audience-snapshot.helper';
import { RecordBoundariesMessageDispatchService } from './record-boundaries-message-dispatch.service';

jest.mock('./message-audience-revalidate.helper', () => ({
  senderStillAuthorized: jest.fn(),
  currentRecipients: jest.fn(),
}));
import {
  currentRecipients,
  senderStillAuthorized,
} from './message-audience-revalidate.helper';

const snapshot = {
  id: 's1',
  tenant_id: 't1',
  organization_id: 'o1',
  kind: 'class',
  sender_user_id: 'teacher',
  target_class_id: 'c1',
};

function dispatchPrisma(
  rows: Array<{ id: string; recipient_user_id: string }>,
) {
  const tx = {
    message_recipient_operations: { updateMany: jest.fn() },
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    message_recipient_operations: {
      findMany: jest
        .fn()
        .mockResolvedValueOnce(rows.map(({ id }) => ({ id })))
        .mockResolvedValueOnce(rows)
        .mockResolvedValue([]),
      updateMany: jest.fn(),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    message_audience_snapshots: { updateMany: jest.fn() },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, tx };
}

describe('BP-MESSAGE-CLASS-001 FR-026 dispatch revalidates the relationship, files need accepted ids and a duplicate dispatch resumes the same operation', () => {
  afterEach(() => jest.resetAllMocks());

  it('BP-MESSAGE-CLASS-001 FR-026: a recipient whose relationship ended before dispatch is withheld and only current recipients are dispatched', async () => {
    const { prisma, tx } = dispatchPrisma([
      { id: 'op-now', recipient_user_id: 'p1' },
      { id: 'op-gone', recipient_user_id: 'p2' },
    ]);
    (senderStillAuthorized as jest.Mock).mockResolvedValue(true);
    (currentRecipients as jest.Mock).mockResolvedValue(new Set(['p1']));
    await new RecordBoundariesMessageDispatchService(prisma as never).resume(
      snapshot as never,
    );
    const calls = tx.message_recipient_operations.updateMany.mock.calls.map(
      (c) => c[0],
    );
    expect(calls[0].where.id).toEqual({ in: ['op-now'] });
    expect(calls[0].data.dispatch_state).toBe('dispatched');
    expect(calls[1].where.id).toEqual({ in: ['op-gone'] });
    expect(calls[1].data).toMatchObject({
      dispatch_state: 'withheld',
      withheld_reason: 'relationship_revoked',
    });
  });

  it('BP-MESSAGE-CLASS-001 FR-026: a sender who lost authority withholds every recipient without consulting the audience', async () => {
    const { prisma, tx } = dispatchPrisma([
      { id: 'op1', recipient_user_id: 'p1' },
    ]);
    (senderStillAuthorized as jest.Mock).mockResolvedValue(false);
    await new RecordBoundariesMessageDispatchService(prisma as never).resume(
      snapshot as never,
    );
    expect(currentRecipients).not.toHaveBeenCalled();
    expect(
      tx.message_recipient_operations.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      dispatch_state: 'withheld',
      withheld_reason: 'sender_authority_revoked',
    });
  });

  it('BP-MESSAGE-CLASS-001 FR-026: a duplicate dispatch resumes the stored snapshot, a changed body is refused and a crash never throws', async () => {
    const stored = {
      ...snapshot,
      intent_digest: 'd1',
      accepted_at: new Date(),
      attachment_file_ids: [],
    };
    const dispatcher = { resume: jest.fn() };
    const accept = jest.fn();
    const key = {
      tenantId: 't1',
      organizationId: 'o1',
      intentId: 'i1',
      digest: 'd1',
    };
    const view = await acceptOrReplay(
      {
        message_audience_snapshots: {
          findFirst: jest.fn().mockResolvedValue(stored),
        },
      } as never,
      dispatcher as never,
      key,
      accept,
    );
    expect(accept).not.toHaveBeenCalled();
    expect(dispatcher.resume).toHaveBeenCalledWith(stored);
    expect(view.id).toBe('s1');
    await expect(
      acceptOrReplay(
        {
          message_audience_snapshots: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ ...stored, intent_digest: 'zz' }),
          },
        } as never,
        { resume: jest.fn() } as never,
        key,
        jest.fn(),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    const crashed = {
      message_recipient_operations: {
        findMany: jest.fn().mockRejectedValue(new Error('lost')),
      },
    };
    await expect(
      new RecordBoundariesMessageDispatchService(crashed as never).resume(
        snapshot as never,
      ),
    ).resolves.toBeUndefined();
  });

  it('BP-MESSAGE-CLASS-001 FR-026: an attachment that is not an accepted object id is refused and dispatch, provider and read states stay separate', async () => {
    const db = {
      file_records: { findMany: jest.fn().mockResolvedValue([{ id: 'f1' }]) },
    };
    await expect(
      assertAcceptedAttachments(db as never, 't1', 'teacher', ['f1', 'f9']),
    ).rejects.toMatchObject({
      code: ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED,
    });
    const view = toOperationView({
      id: 'op',
      recipient_user_id: 'p1',
      channel: 'in_app',
      authorization_outcome: 'authorized',
      dispatch_state: 'dispatched',
      withheld_reason: null,
      dispatched_at: new Date('2026-11-12T08:00:00Z'),
      provider_state: 'not_requested',
      read_state: 'unread',
      read_at: null,
    });
    expect(view).toMatchObject({
      dispatch_state: 'dispatched',
      provider_state: 'not_requested',
      read_state: 'unread',
    });
  });
});
