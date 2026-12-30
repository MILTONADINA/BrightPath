import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  applyBatchItem,
  batchReport,
  batchStatusFrom,
  reasonClassFor,
} from './progression-batch-item.helper';
import { writeLearnerMembershipAudit } from './learner-membership-audit.helper';
import { applyDecisionEffect } from './learner-membership-transition.helper';

jest.mock('./learner-membership-audit.helper', () => ({
  writeLearnerMembershipAudit: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./learner-membership-transition.helper', () => ({
  applyDecisionEffect: jest.fn(),
  loadPolicyInForce: jest
    .fn()
    .mockResolvedValue({ id: 'policy-1', requiredEvidence: [] }),
  evidenceGaps: jest.fn().mockReturnValue([]),
}));

const scope = { tenantId: 'tenant-1', organizationId: 'org-1' } as never;
const item = {
  id: 'bi-1',
  item_intent_id: 'idem-test-1',
  decision_id: 'dec-1',
};
const decision = (over: Record<string, unknown> = {}) => ({
  id: 'dec-1',
  kind: 'promote',
  status: 'approved',
  learner_id: 'lrn-1',
  source_membership_id: 'mem-1',
  target_cohort_id: 'coh-2',
  effective_from: new Date('2026-09-01T00:00:00.000Z'),
  ...over,
});

function mk(over: Record<string, Record<string, jest.Mock>> = {}) {
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    progression_batch_items: {
      findFirst: jest.fn().mockResolvedValue({ outcome: null }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    progression_decisions: {
      findFirst: jest.fn().mockResolvedValue(decision()),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    progression_decision_corrections: { count: jest.fn().mockResolvedValue(0) },
  } as Record<string, Record<string, jest.Mock> | jest.Mock>;
  for (const [k, v] of Object.entries(over))
    tx[k] = { ...(tx[k] as object), ...v };
  const prisma = {
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
  };
  return {
    tx: tx as never as {
      progression_batch_items: Record<string, jest.Mock>;
      progression_decisions: Record<string, jest.Mock>;
      progression_decision_corrections: Record<string, jest.Mock>;
    },
    prisma,
  };
}

beforeEach(() => {
  (writeLearnerMembershipAudit as jest.Mock).mockClear();
  (applyDecisionEffect as jest.Mock)
    .mockReset()
    .mockResolvedValue({ effectId: 'eff-1' });
});

describe('applyBatchItem', () => {
  it('skips an item that no longer exists or already has an outcome', async () => {
    const m = mk({
      progression_batch_items: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(applyBatchItem(m.prisma as never, scope, item)).resolves.toBe(
      'skipped',
    );
    m.tx.progression_batch_items.findFirst.mockResolvedValue({
      outcome: 'succeeded',
    });
    await expect(applyBatchItem(m.prisma as never, scope, item)).resolves.toBe(
      'skipped',
    );
    expect(applyDecisionEffect).not.toHaveBeenCalled();
  });

  it('records a missing decision as that item failure, not a batch failure', async () => {
    const m = mk({
      progression_decisions: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    await expect(applyBatchItem(m.prisma as never, scope, item)).resolves.toBe(
      'failed',
    );
    expect(m.tx.progression_batch_items.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          outcome: 'failed',
          outcome_reason: 'decision_not_approved',
        }),
      }),
    );
    expect(writeLearnerMembershipAudit).toHaveBeenCalledWith(
      expect.anything(),
      scope,
      'progression.batch.item.failed',
      'ProgressionBatchItem',
      'bi-1',
      expect.objectContaining({ reason_class: 'decision_not_approved' }),
    );
  });

  it('fails a decision that is approved but has no source membership', async () => {
    const m = mk({
      progression_decisions: {
        findFirst: jest
          .fn()
          .mockResolvedValue(decision({ source_membership_id: null })),
      },
    });
    await expect(applyBatchItem(m.prisma as never, scope, item)).resolves.toBe(
      'failed',
    );
    expect(applyDecisionEffect).not.toHaveBeenCalled();
  });

  it('fails an already-effective decision whose earlier batch left no effect id', async () => {
    const m = mk({
      progression_decisions: {
        findFirst: jest
          .fn()
          .mockResolvedValue(decision({ status: 'effective' })),
      },
    });
    m.tx.progression_batch_items.findFirst
      .mockResolvedValueOnce({ outcome: null })
      .mockResolvedValueOnce({ effect_id: null });
    await expect(applyBatchItem(m.prisma as never, scope, item)).resolves.toBe(
      'failed',
    );
  });

  it('skips an already-effective decision and stores the earlier effect id', async () => {
    const m = mk({
      progression_decisions: {
        findFirst: jest
          .fn()
          .mockResolvedValue(decision({ status: 'effective' })),
      },
    });
    m.tx.progression_batch_items.findFirst
      .mockResolvedValueOnce({ outcome: null })
      .mockResolvedValueOnce({ effect_id: 'eff-old' });
    await expect(applyBatchItem(m.prisma as never, scope, item)).resolves.toBe(
      'skipped',
    );
    expect(
      m.tx.progression_batch_items.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      outcome: 'succeeded',
      outcome_reason: 'already_applied',
      effect_id: 'eff-old',
    });
    expect(writeLearnerMembershipAudit).toHaveBeenCalledWith(
      expect.anything(),
      scope,
      'progression.batch.item.skipped',
      'ProgressionBatchItem',
      'bi-1',
      expect.objectContaining({ effect_id: 'eff-old' }),
    );
    expect(applyDecisionEffect).not.toHaveBeenCalled();
  });

  it('fails a decision revoked or amended after approval', async () => {
    const m = mk({
      progression_decision_corrections: {
        count: jest.fn().mockResolvedValue(1),
      },
    });
    await expect(applyBatchItem(m.prisma as never, scope, item)).resolves.toBe(
      'failed',
    );
    expect(
      m.tx.progression_batch_items.updateMany.mock.calls[0][0].data
        .outcome_reason,
    ).toBe('decision_superseded');
    expect(applyDecisionEffect).not.toHaveBeenCalled();
  });

  it('applies the decision, marks it effective and settles the item as succeeded', async () => {
    const m = mk();
    await expect(applyBatchItem(m.prisma as never, scope, item)).resolves.toBe(
      'succeeded',
    );
    expect(applyDecisionEffect).toHaveBeenCalledWith(
      expect.anything(),
      scope,
      expect.objectContaining({
        id: 'dec-1',
        sourceMembershipId: 'mem-1',
        targetCohortId: 'coh-2',
      }),
    );
    expect(m.tx.progression_decisions.updateMany.mock.calls[0][0].data).toEqual(
      { status: 'effective', result_membership_id: 'eff-1' },
    );
    expect(
      m.tx.progression_batch_items.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      outcome: 'succeeded',
      outcome_reason: null,
      effect_id: 'eff-1',
    });
  });

  it('records a conflict failure when the decision flip loses the compare-and-set', async () => {
    const m = mk({
      progression_decisions: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    });
    await expect(applyBatchItem(m.prisma as never, scope, item)).resolves.toBe(
      'failed',
    );
    expect(
      m.tx.progression_batch_items.updateMany.mock.calls.at(-1)?.[0].data
        .outcome_reason,
    ).toBe('conflict');
  });

  it('records a conflict failure when the item outcome was settled concurrently', async () => {
    const m = mk();
    m.tx.progression_batch_items.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    await expect(applyBatchItem(m.prisma as never, scope, item)).resolves.toBe(
      'failed',
    );
  });

  it('reports skipped when the failure record itself finds the item already settled', async () => {
    const m = mk({
      progression_decisions: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    m.tx.progression_batch_items.updateMany.mockResolvedValue({ count: 0 });
    await expect(applyBatchItem(m.prisma as never, scope, item)).resolves.toBe(
      'skipped',
    );
    expect(writeLearnerMembershipAudit).not.toHaveBeenCalled();
  });

  it('maps a unique violation to a conflict failure and rethrows non-domain errors', async () => {
    const m = mk({
      progression_decisions: {
        findFirst: jest
          .fn()
          .mockRejectedValueOnce(
            Object.assign(new Error('unique'), { code: 'P2002' }),
          ),
      },
    });
    await expect(applyBatchItem(m.prisma as never, scope, item)).resolves.toBe(
      'failed',
    );
    const boom = new Error('db down');
    const m2 = mk({
      progression_decisions: { findFirst: jest.fn().mockRejectedValue(boom) },
    });
    await expect(applyBatchItem(m2.prisma as never, scope, item)).rejects.toBe(
      boom,
    );
  });
});

describe('batch projections', () => {
  it('classifies refusal reasons and falls back to refused', () => {
    expect(
      reasonClassFor(
        new DomainException(ErrorCode.PROGRESSION_CAPACITY_EXCEEDED, 'full'),
      ),
    ).toBe('capacity');
    expect(
      reasonClassFor(new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'x')),
    ).toBe('refused');
  });

  it('derives status from stored outcomes only', () => {
    expect(batchStatusFrom(['succeeded', null])).toBe('interrupted');
    expect(batchStatusFrom(['succeeded', 'failed'])).toBe(
      'completed_with_failures',
    );
    expect(batchStatusFrom(['succeeded'])).toBe('completed');
  });

  it('projects already-applied rows as skipped and counts every class', () => {
    const report = batchReport('b-1', [
      {
        decision_id: 'd1',
        item_intent_id: 'i1',
        effect_id: 'e1',
        outcome: 'succeeded',
        outcome_reason: null,
      },
      {
        decision_id: 'd2',
        item_intent_id: 'i2',
        effect_id: 'e2',
        outcome: 'succeeded',
        outcome_reason: 'already_applied',
      },
      {
        decision_id: 'd3',
        item_intent_id: 'i3',
        effect_id: null,
        outcome: 'failed',
        outcome_reason: 'capacity',
      },
      {
        decision_id: 'd4',
        item_intent_id: 'i4',
        effect_id: null,
        outcome: null,
        outcome_reason: null,
      },
    ]);
    expect(report).toMatchObject({
      id: 'b-1',
      status: 'interrupted',
      counts: { succeeded: 1, failed: 1, skipped: 1, not_applied: 1 },
      invoices_created: 0,
    });
    expect(report.items[1].outcome).toBe('skipped');
  });
});
