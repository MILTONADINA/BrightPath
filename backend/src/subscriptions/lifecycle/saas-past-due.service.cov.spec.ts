jest.mock('./saas-lifecycle-store.helper', () => ({
  advanceSubscription: jest.fn(),
  auditRefusal: jest.fn(),
  dbNow: jest.fn(),
  findTransitionByIntent: jest.fn(),
  loadEffectivePolicy: jest.fn(),
  loadIntentFacts: jest.fn(),
  loadSubscriptionById: jest.fn(),
  recordTransition: jest.fn(),
  SERIALIZABLE: { isolationLevel: 'Serializable' },
}));
jest.mock(
  '../../common/graph-workflow-account-release-recovery-policy-helper',
  () => ({
    evaluatePastDueEntry: jest.fn(),
    evaluatePastDueExit: jest.fn(),
  }),
);

import { feature93Metrics } from '../release/release-operation-metrics.helper';
import {
  evaluatePastDueEntry,
  evaluatePastDueExit,
} from '../../common/graph-workflow-account-release-recovery-policy-helper';
import * as store from './saas-lifecycle-store.helper';
import { SaasPastDueService } from './saas-past-due.service';

const NOW = new Date('2026-06-01T00:00:00Z');
const SUB = {
  id: 'sub-1',
  tenant_id: 'ten-1',
  status: 'active',
  current_period_end: new Date('2026-05-01'),
};
const ACTOR = { id: 'op-1' } as never;
const DTO = {
  intent_id: 'i1',
  policy_id: 'pol-1',
  evidence_ref: 'ev',
  base_version: 3,
} as never;
const m = <T extends (...a: never[]) => unknown>(f: unknown) =>
  f as jest.MockedFunction<T>;

function build() {
  const prisma = {
    $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb({ tx: true })),
  };
  const audit = { log: jest.fn() };
  const health = { health: jest.fn().mockResolvedValue('healthy') };
  return {
    prisma,
    audit,
    health,
    svc: new SaasPastDueService(
      prisma as never,
      audit as never,
      health as never,
    ),
  };
}

describe('SaasPastDueService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    m(store.loadSubscriptionById).mockResolvedValue(SUB as never);
    m(store.findTransitionByIntent).mockResolvedValue(null as never);
    m(store.dbNow).mockResolvedValue(NOW as never);
    m(store.loadEffectivePolicy).mockResolvedValue({ id: 'pol-1' } as never);
    m(store.loadIntentFacts).mockResolvedValue([] as never);
    m(store.advanceSubscription).mockResolvedValue(4 as never);
  });

  describe('enter', () => {
    it('replays an already-recorded intent without re-evaluating or counting', async () => {
      const { svc, prisma } = build();
      m(store.findTransitionByIntent).mockResolvedValue({
        to_version: 4,
      } as never);
      const before = feature93Metrics.past_due_entered_total;
      const out = await svc.enter('sub-1', DTO, ACTOR);
      expect(out).toEqual({
        subscription_id: 'sub-1',
        status: 'past_due',
        version: 4,
      });
      expect(evaluatePastDueEntry).not.toHaveBeenCalled();
      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
      });
      expect(store.findTransitionByIntent).toHaveBeenCalledWith(
        { tx: true },
        SUB,
        'i1',
        'past_due_entered',
      );
      expect(feature93Metrics.past_due_entered_total).toBe(before + 1);
    });

    it('records the transition when the decision allows entry under the exact policy', async () => {
      const { svc, audit, health } = build();
      m(evaluatePastDueEntry).mockReturnValue({
        allowed: true,
        refusals: [],
      } as never);
      const out = await svc.enter('sub-1', DTO, ACTOR);
      expect(health.health).toHaveBeenCalledWith('ten-1');
      expect(m(evaluatePastDueEntry).mock.calls[0][0]).toEqual(
        expect.objectContaining({
          policy: { id: 'pol-1' },
          nonCollectionEvidenceRef: 'ev',
          dbNow: NOW,
        }),
      );
      expect(store.advanceSubscription).toHaveBeenCalledWith(
        { tx: true },
        SUB,
        3,
        { status: 'past_due' },
        NOW,
      );
      expect(store.recordTransition).toHaveBeenCalledWith(
        { tx: true },
        audit,
        SUB,
        ACTOR,
        expect.objectContaining({
          transition: 'past_due_entered',
          toStatus: 'past_due',
          fromVersion: 3,
          toVersion: 4,
          policyId: 'pol-1',
        }),
      );
      expect(out.version).toBe(4);
    });

    it('passes no policy when the supplied policy id is not the effective one, and audits the refusal', async () => {
      const { svc, audit } = build();
      m(store.loadEffectivePolicy).mockResolvedValue({ id: 'other' } as never);
      m(evaluatePastDueEntry).mockReturnValue({
        allowed: false,
        refusals: ['POLICY_ABSENT'],
      } as never);
      await expect(svc.enter('sub-1', DTO, ACTOR)).rejects.toBeDefined();
      expect(m(evaluatePastDueEntry).mock.calls[0][0].policy).toBeNull();
      expect(store.advanceSubscription).not.toHaveBeenCalled();
      expect(store.auditRefusal).toHaveBeenCalledWith(
        audit,
        SUB,
        ACTOR,
        'past_due_refused',
      );
    });
  });

  describe('clear', () => {
    it('replays an already-recorded clear', async () => {
      const { svc } = build();
      m(store.findTransitionByIntent).mockResolvedValue({
        to_version: 5,
      } as never);
      expect(await svc.clear('sub-1', DTO, ACTOR)).toEqual({
        subscription_id: 'sub-1',
        status: 'active',
        version: 5,
      });
      expect(store.findTransitionByIntent).toHaveBeenCalledWith(
        { tx: true },
        SUB,
        'i1',
        'past_due_cleared',
      );
      expect(evaluatePastDueExit).not.toHaveBeenCalled();
    });

    it('records the clear when settlement evidence is accepted and the policy matches', async () => {
      const { svc, audit } = build();
      m(evaluatePastDueExit).mockReturnValue({ refusals: [] } as never);
      const out = await svc.clear('sub-1', DTO, ACTOR);
      expect(store.advanceSubscription).toHaveBeenCalledWith(
        { tx: true },
        SUB,
        3,
        { status: 'active' },
        NOW,
      );
      expect(store.recordTransition).toHaveBeenCalledWith(
        { tx: true },
        audit,
        SUB,
        ACTOR,
        expect.objectContaining({
          transition: 'past_due_cleared',
          toStatus: 'active',
          toVersion: 4,
        }),
      );
      expect(out).toEqual({
        subscription_id: 'sub-1',
        status: 'active',
        version: 4,
      });
    });

    it('refuses with POLICY_ABSENT when the policy does not match, and audits the refusal', async () => {
      const { svc, audit } = build();
      m(evaluatePastDueExit).mockReturnValue({ refusals: [] } as never);
      m(store.loadEffectivePolicy).mockResolvedValue(null as never);
      await expect(svc.clear('sub-1', DTO, ACTOR)).rejects.toBeDefined();
      expect(store.advanceSubscription).not.toHaveBeenCalled();
      expect(store.auditRefusal).toHaveBeenCalledWith(
        audit,
        SUB,
        ACTOR,
        'past_due_clear_refused',
      );
    });

    it('refuses when the exit decision carries refusals', async () => {
      const { svc } = build();
      m(evaluatePastDueExit).mockReturnValue({
        refusals: ['UNSETTLED'],
      } as never);
      await expect(svc.clear('sub-1', DTO, ACTOR)).rejects.toBeDefined();
      expect(store.recordTransition).not.toHaveBeenCalled();
    });
  });
});
