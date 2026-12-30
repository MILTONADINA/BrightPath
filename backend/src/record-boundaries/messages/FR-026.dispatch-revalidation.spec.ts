/**
 * FR-026 (BP-MESSAGE-CLASS-001; BP-BLUEPRINT-0059-R03-AC-001, -0285-R02-AC-001,
 * -0478-R02-AC-001): a relationship change after the snapshot and before
 * dispatch is revalidated and the former recipient gets nothing; files need
 * accepted object ids; duplicate dispatch resumes the same operation; durable
 * records survive a crash and provider/read states stay distinct.
 */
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
  claimedRows: Array<{ id: string; recipient_user_id: string }>,
) {
  const tx = {
    message_recipient_operations: { updateMany: jest.fn() },
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    message_recipient_operations: {
      findMany: jest
        .fn()
        .mockResolvedValueOnce(claimedRows.map(({ id }) => ({ id })))
        .mockResolvedValueOnce(claimedRows)
        .mockResolvedValue([]),
      updateMany: jest.fn(),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    message_audience_snapshots: { updateMany: jest.fn() },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, tx };
}

describe('FR-026 dispatch-time revalidation', () => {
  afterEach(() => jest.resetAllMocks());

  it('withholds a former recipient and dispatches only current ones', async () => {
    const { prisma, tx } = dispatchPrisma([
      { id: 'op-current', recipient_user_id: 'parent-a' },
      { id: 'op-former', recipient_user_id: 'parent-b' },
    ]);
    (senderStillAuthorized as jest.Mock).mockResolvedValue(true);
    (currentRecipients as jest.Mock).mockResolvedValue(new Set(['parent-a']));
    await new RecordBoundariesMessageDispatchService(prisma as never).resume(
      snapshot as never,
    );
    const calls = tx.message_recipient_operations.updateMany.mock.calls.map(
      (c) => c[0],
    );
    expect(calls[0].where.id).toEqual({ in: ['op-current'] });
    expect(calls[0].data.dispatch_state).toBe('dispatched');
    expect(calls[1].where.id).toEqual({ in: ['op-former'] });
    expect(calls[1].data).toMatchObject({
      dispatch_state: 'withheld',
      withheld_reason: 'relationship_revoked',
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('withholds everyone when the sender lost the assignment or grant', async () => {
    const { prisma, tx } = dispatchPrisma([
      { id: 'op1', recipient_user_id: 'parent-a' },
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

  it('never throws on a crash mid-dispatch; the durable rows stay pending', async () => {
    const prisma = {
      message_recipient_operations: {
        findMany: jest.fn().mockRejectedValue(new Error('connection lost')),
      },
    };
    await expect(
      new RecordBoundariesMessageDispatchService(prisma as never).resume(
        snapshot as never,
      ),
    ).resolves.toBeUndefined();
  });

  it('a duplicate send with the same intent resumes the same snapshot', async () => {
    const stored = {
      ...snapshot,
      intent_digest: 'd1',
      accepted_at: new Date(),
      attachment_file_ids: [],
    };
    const prisma = {
      message_audience_snapshots: {
        findFirst: jest.fn().mockResolvedValue(stored),
      },
    };
    const dispatcher = { resume: jest.fn() };
    const accept = jest.fn();
    const view = await acceptOrReplay(
      prisma as never,
      dispatcher as never,
      { tenantId: 't1', organizationId: 'o1', intentId: 'i1', digest: 'd1' },
      accept,
    );
    expect(accept).not.toHaveBeenCalled();
    expect(dispatcher.resume).toHaveBeenCalledWith(stored);
    expect(view.id).toBe('s1');
  });

  it('refuses the same intent with a different body', async () => {
    const prisma = {
      message_audience_snapshots: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ ...snapshot, intent_digest: 'other' }),
      },
    };
    await expect(
      acceptOrReplay(
        prisma as never,
        { resume: jest.fn() } as never,
        { tenantId: 't1', organizationId: 'o1', intentId: 'i1', digest: 'd1' },
        jest.fn(),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });

  it('refuses an attachment that is not an accepted object id', async () => {
    const db = {
      file_records: { findMany: jest.fn().mockResolvedValue([{ id: 'f1' }]) },
    };
    await expect(
      assertAcceptedAttachments(db as never, 't1', 'teacher', ['f1', 'f2']),
    ).rejects.toMatchObject({
      code: ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED,
    });
  });

  it('keeps dispatch, provider and read states as separate fields', () => {
    const view = toOperationView({
      id: 'op',
      recipient_user_id: 'parent-a',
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
      read_at: null,
    });
  });
});
