import { ErrorCode } from '../common/errors/error-codes';
import { AidAppealsService } from './aid-appeals.service';

jest.mock('./finance-adjustments-intent.helper', () => ({
  ...jest.requireActual('./finance-adjustments-intent.helper'),
  writeFinanceAdjustmentsAudit: jest.fn().mockResolvedValue(undefined),
}));
import { writeFinanceAdjustmentsAudit } from './finance-adjustments-intent.helper';

const P = {
  tenantId: 'ten-1',
  organizationId: 'org-1',
  actorId: 'applicant',
  operationId: 'op',
};
const LEAF = { tenant_id: 'ten-1', organization_id: 'org-1' };
const DAY = 86_400_000;
const NOW = new Date('2026-06-10T00:00:00Z');

function build() {
  const tx = {
    aid_decisions: { findFirst: jest.fn() },
    aid_appeals: {
      create: jest.fn().mockResolvedValue({ id: 'ap-1' }),
      findFirst: jest.fn(),
    },
    aid_appeal_decisions: { create: jest.fn() },
  };
  const prisma = {
    aid_appeals: { findFirst: jest.fn().mockResolvedValue(null) },
    aid_appeal_decisions: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { tx, prisma, svc: new AidAppealsService(prisma as never) };
}

const dto = {
  intent_id: 'i1',
  decision_id: 'dec-1',
  grounds: 'unfair',
  evidence_refs: ['e1'],
} as never;
const decision = (over: Record<string, unknown> = {}) => ({
  id: 'dec-1',
  created_at: new Date(NOW.getTime() - 2 * DAY),
  application: { submitted_by: 'applicant', conflicted_reviewer_ids: [] },
  policy: { appeal_window_days: 5 },
  ...over,
});

describe('AidAppealsService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('submit creates a scoped appeal inside the window and audits it', async () => {
    const { tx, svc } = build();
    tx.aid_decisions.findFirst.mockResolvedValue(decision());
    const out = await svc.submit(P as never, dto, NOW);
    expect(tx.aid_decisions.findFirst.mock.calls[0][0].where).toEqual({
      id: 'dec-1',
      ...LEAF,
    });
    expect(tx.aid_appeals.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        ...LEAF,
        decision_id: 'dec-1',
        submitted_by: 'applicant',
        grounds: 'unfair',
        intent_id: 'i1',
      }),
    );
    expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledWith(
      tx,
      P,
      'aid.appeal.submitted',
      'aid_appeal',
      'ap-1',
      'i1',
    );
    expect(out).toEqual({
      id: 'ap-1',
      record: 'appeal',
      state: 'submitted',
      replayed: false,
    });
  });

  it('submit hides a decision outside the leaf scope', async () => {
    const { tx, svc } = build();
    tx.aid_decisions.findFirst.mockResolvedValue(null);
    await expect(svc.submit(P as never, dto, NOW)).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
    expect(tx.aid_appeals.create).not.toHaveBeenCalled();
  });

  it('submit refuses anyone but the applicant', async () => {
    const { tx, svc } = build();
    tx.aid_decisions.findFirst.mockResolvedValue(
      decision({ application: { submitted_by: 'someone-else' } }),
    );
    await expect(svc.submit(P as never, dto, NOW)).rejects.toMatchObject({
      code: ErrorCode.FINANCE_SAME_ACTOR,
    });
    expect(tx.aid_appeals.create).not.toHaveBeenCalled();
  });

  it('submit refuses once the appeal window has closed', async () => {
    const { tx, svc } = build();
    tx.aid_decisions.findFirst.mockResolvedValue(
      decision({ created_at: new Date(NOW.getTime() - 6 * DAY) }),
    );
    await expect(svc.submit(P as never, dto, NOW)).rejects.toMatchObject({
      code: ErrorCode.FINANCE_STATE_INVALID,
    });
    expect(tx.aid_appeals.create).not.toHaveBeenCalled();
  });

  describe('decide', () => {
    const dd = {
      intent_id: 'i2',
      outcome: 'upheld',
      reason: 'ok reason',
    } as never;
    const reviewer = { ...P, actorId: 'reviewer' };
    const appeal = (over: Record<string, unknown> = {}) => ({
      id: 'ap-1',
      submitted_by: 'applicant',
      outcome: null,
      decision: {
        decided_by: 'first-decider',
        application: { submitted_by: 'applicant', conflicted_reviewer_ids: [] },
      },
      ...over,
    });

    it('records the appeal outcome by a non-conflicted reviewer and audits it', async () => {
      const { tx, svc } = build();
      tx.aid_appeals.findFirst.mockResolvedValue(appeal());
      tx.aid_appeal_decisions.create.mockResolvedValue({
        appeal_id: 'ap-1',
        outcome: 'upheld',
      });
      const out = await svc.decide(reviewer as never, 'ap-1', dd);
      expect(tx.aid_appeals.findFirst.mock.calls[0][0].where).toEqual({
        id: 'ap-1',
        ...LEAF,
      });
      expect(tx.aid_appeal_decisions.create.mock.calls[0][0].data).toEqual(
        expect.objectContaining({
          ...LEAF,
          appeal_id: 'ap-1',
          outcome: 'upheld',
          decided_by: 'reviewer',
          intent_id: 'i2',
        }),
      );
      expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledWith(
        tx,
        reviewer,
        'aid.appeal.decided',
        'aid_appeal',
        'ap-1',
        'i2',
      );
      expect(out).toEqual({
        id: 'ap-1',
        record: 'appeal',
        state: 'upheld',
        replayed: false,
      });
    });

    it('hides an appeal outside the leaf scope and refuses a second decision', async () => {
      const { tx, svc } = build();
      tx.aid_appeals.findFirst.mockResolvedValue(null);
      await expect(
        svc.decide(reviewer as never, 'x', dd),
      ).rejects.toMatchObject({ code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND });
      tx.aid_appeals.findFirst.mockResolvedValue(
        appeal({ outcome: { id: 'o' } }),
      );
      await expect(
        svc.decide(reviewer as never, 'ap-1', dd),
      ).rejects.toMatchObject({ code: ErrorCode.FINANCE_STATE_INVALID });
    });

    it('refuses the original decider as appeal reviewer', async () => {
      const { tx, svc } = build();
      tx.aid_appeals.findFirst.mockResolvedValue(appeal());
      await expect(
        svc.decide({ ...P, actorId: 'first-decider' } as never, 'ap-1', dd),
      ).rejects.toMatchObject({
        code: ErrorCode.AID_REVIEWER_CONFLICT,
      });
      expect(tx.aid_appeal_decisions.create).not.toHaveBeenCalled();
    });
  });
});
