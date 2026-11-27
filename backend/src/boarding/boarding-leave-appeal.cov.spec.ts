import { reopenLeaveForReview } from './boarding-leave-appeal.helper';
import {
  appendLeaveDecisionVersion,
  latestLeaveDecision,
} from './boarding-leave-decision-version.helper';

jest.mock('./boarding-leave-decision-version.helper', () => ({
  appendLeaveDecisionVersion: jest.fn().mockResolvedValue(undefined),
  latestLeaveDecision: jest.fn(),
  conflictedReviewer: jest.fn(() => new Error('CONFLICTED_REVIEWER')),
  staleVersion: jest.fn(() => new Error('STALE_VERSION')),
}));

const input = {
  id: 'e1',
  tenantId: 't1',
  actorId: 'u2',
  kind: 'APPEAL' as const,
  reason: 'new evidence',
  baseVersion: 1,
  intentId: 'i1',
};

function build(over: { replay?: unknown; count?: number }) {
  const tx = {
    exeat_requests: {
      findFirst: jest.fn().mockResolvedValue({ status: 'rejected' }),
      updateMany: jest.fn().mockResolvedValue({ count: over.count ?? 1 }),
    },
    boarding_leave_decisions: {
      findFirst: jest.fn().mockResolvedValue(over.replay ?? null),
    },
  };
  const prisma = {
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  return { tx, prisma: prisma as never };
}

describe('reopenLeaveForReview edge branches', () => {
  beforeEach(() => jest.clearAllMocks());

  it('refuses an intent previously used on another leave', async () => {
    const { prisma, tx } = build({
      replay: { leave_id: 'other', kind: 'APPEAL' },
    });
    await expect(reopenLeaveForReview(prisma, input)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'INTENT_CONFLICT' }),
    });
    expect(tx.exeat_requests.updateMany).not.toHaveBeenCalled();
  });

  it('refuses an intent that recorded a plain decision', async () => {
    const { prisma } = build({ replay: { leave_id: 'e1', kind: 'DECISION' } });
    await expect(reopenLeaveForReview(prisma, input)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'INTENT_CONFLICT' }),
    });
  });

  it('refuses when no decision version exists', async () => {
    const { prisma } = build({});
    (latestLeaveDecision as jest.Mock).mockResolvedValue(null);
    await expect(reopenLeaveForReview(prisma, input)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'NO_DECISION_RECORD' }),
    });
    expect(appendLeaveDecisionVersion).not.toHaveBeenCalled();
  });

  it('reports a stale version when the status transition loses a race', async () => {
    const { prisma, tx } = build({ count: 0 });
    (latestLeaveDecision as jest.Mock).mockResolvedValue({
      version: 1,
      decided_by: 'u1',
    });
    await expect(reopenLeaveForReview(prisma, input)).rejects.toThrow(
      'STALE_VERSION',
    );
    expect(tx.exeat_requests.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 't1', status: 'rejected' }),
      }),
    );
  });
});
