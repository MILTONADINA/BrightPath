import { ErrorCode } from '../common/errors/error-codes';

jest.mock('./finance-adjustments-intent.helper', () => ({
  ...jest.requireActual('./finance-adjustments-intent.helper'),
  writeFinanceAdjustmentsAudit: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./finance-adjustments-scope.helper', () => ({
  ...jest.requireActual('./finance-adjustments-scope.helper'),
  assertLearnerInLeaf: jest.fn().mockResolvedValue(undefined),
}));

import { AidIntakeService, assertPolicyCurrent } from './aid-intake.service';
import { writeFinanceAdjustmentsAudit } from './finance-adjustments-intent.helper';
import { assertLearnerInLeaf } from './finance-adjustments-scope.helper';

const P = {
  tenantId: 'ten-1',
  organizationId: 'org-1',
  actorId: 'actor',
  operationId: 'op',
};
const LEAF = { tenant_id: 'ten-1', organization_id: 'org-1' };

function build() {
  const tx = {
    aid_policies: { findFirst: jest.fn(), create: jest.fn() },
    aid_applications: { create: jest.fn().mockResolvedValue({ id: 'app-1' }) },
    aid_decisions: {
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      upsert: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
  const prisma = {
    aid_policies: { findFirst: jest.fn().mockResolvedValue(null) },
    aid_applications: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { tx, svc: new AidIntakeService(prisma as never) };
}

describe('assertPolicyCurrent', () => {
  it('returns the scoped policy when nothing supersedes it', async () => {
    const { tx } = build();
    tx.aid_policies.findFirst
      .mockResolvedValueOnce({ id: 'pol-1' })
      .mockResolvedValueOnce(null);
    await expect(
      assertPolicyCurrent(tx as never, P as never, 'pol-1'),
    ).resolves.toEqual({ id: 'pol-1' });
    expect(tx.aid_policies.findFirst.mock.calls[0][0].where).toEqual({
      id: 'pol-1',
      ...LEAF,
    });
    expect(tx.aid_policies.findFirst.mock.calls[1][0].where).toEqual({
      ...LEAF,
      supersedes_id: 'pol-1',
    });
  });

  it('hides a policy outside the leaf and refuses a superseded one', async () => {
    const { tx } = build();
    tx.aid_policies.findFirst.mockResolvedValueOnce(null);
    await expect(
      assertPolicyCurrent(tx as never, P as never, 'x'),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
    tx.aid_policies.findFirst
      .mockResolvedValueOnce({ id: 'pol-1' })
      .mockResolvedValueOnce({ id: 'pol-2' });
    await expect(
      assertPolicyCurrent(tx as never, P as never, 'pol-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_STALE_BASE,
    });
  });
});

describe('AidIntakeService', () => {
  beforeEach(() => jest.clearAllMocks());

  const policyDto = (over: Record<string, unknown> = {}) =>
    ({
      intent_id: 'i1',
      name: 'Bursary',
      eligibility_ref: 'e',
      prohibited_proxies: ['x'],
      appeal_policy_ref: 'a',
      appeal_window_days: 14,
      currency: 'USD',
      budget: '1000.00',
      applications_open_from: '2026-01-01T00:00:00Z',
      applications_close_at: '2026-03-01T00:00:00Z',
      ...over,
    }) as never;

  it('publishPolicy refuses an empty application window before any write', async () => {
    const { tx, svc } = build();
    await expect(
      svc.publishPolicy(
        P as never,
        policyDto({ applications_close_at: '2026-01-01T00:00:00Z' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_POLICY_REQUIRED });
    expect(tx.aid_policies.create).not.toHaveBeenCalled();
  });

  it('publishPolicy creates version 1, and bumps the version when superseding a current policy', async () => {
    const { tx, svc } = build();
    tx.aid_policies.create.mockResolvedValue({ id: 'pol-new' });
    const first = await svc.publishPolicy(P as never, policyDto());
    expect(tx.aid_policies.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        ...LEAF,
        version: 1,
        supersedes_id: null,
        budget_minor: 100_000n,
        published_by: 'actor',
      }),
    );
    expect(first).toEqual({
      id: 'pol-new',
      record: 'policy',
      state: 'published',
      replayed: false,
    });
    expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledWith(
      tx,
      P,
      'aid.policy.published',
      'aid_policy',
      'pol-new',
      'i1',
    );

    tx.aid_policies.findFirst
      .mockResolvedValueOnce({ id: 'pol-1', version: 3 })
      .mockResolvedValueOnce(null);
    await svc.publishPolicy(
      P as never,
      policyDto({ intent_id: 'i2', supersedes_id: 'pol-1' }),
    );
    expect(tx.aid_policies.create.mock.calls[1][0].data).toEqual(
      expect.objectContaining({ version: 4, supersedes_id: 'pol-1' }),
    );
  });

  it('publishing a superseding policy changes no recorded award', async () => {
    const { tx, svc } = build();
    tx.aid_policies.create.mockResolvedValue({ id: 'pol-new' });
    tx.aid_policies.findFirst
      .mockResolvedValueOnce({ id: 'pol-1', version: 3 })
      .mockResolvedValueOnce(null);
    const principal: Parameters<AidIntakeService['publishPolicy']>[0] = P;
    await svc.publishPolicy(
      principal,
      policyDto({ intent_id: 'i3', supersedes_id: 'pol-1' }),
    );
    expect(tx.aid_policies.create).toHaveBeenCalledTimes(1);
    for (const write of Object.values(tx.aid_decisions)) {
      expect(write).not.toHaveBeenCalled();
    }
    expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledTimes(1);
    expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledWith(
      tx,
      P,
      'aid.policy.published',
      'aid_policy',
      'pol-new',
      'i3',
    );
  });

  describe('submitApplication', () => {
    const appDto = {
      intent_id: 'i1',
      policy_id: 'pol-1',
      student_id: 'stu-1',
      evidence_refs: ['e'],
      conflicted_reviewer_ids: [],
    } as never;
    const policy = {
      id: 'pol-1',
      applications_open_from: new Date('2026-01-01'),
      applications_close_at: new Date('2026-03-01'),
    };

    it('accepts an application inside the window for a learner in the leaf', async () => {
      const { tx, svc } = build();
      tx.aid_policies.findFirst
        .mockResolvedValueOnce(policy)
        .mockResolvedValueOnce(null);
      const out = await svc.submitApplication(
        P as never,
        appDto,
        new Date('2026-02-01'),
      );
      expect(assertLearnerInLeaf).toHaveBeenCalledWith(tx, P, 'stu-1');
      expect(tx.aid_applications.create.mock.calls[0][0].data).toEqual(
        expect.objectContaining({
          ...LEAF,
          policy_id: 'pol-1',
          student_id: 'stu-1',
          submitted_by: 'actor',
        }),
      );
      expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledWith(
        tx,
        P,
        'aid.application.submitted',
        'aid_application',
        'app-1',
        'i1',
      );
      expect(out).toEqual({
        id: 'app-1',
        record: 'application',
        state: 'submitted',
        replayed: false,
      });
    });

    it('refuses before the window opens and after it closes', async () => {
      const { tx, svc } = build();
      for (const when of ['2025-12-31', '2026-03-02']) {
        tx.aid_policies.findFirst
          .mockResolvedValueOnce(policy)
          .mockResolvedValueOnce(null);
        await expect(
          svc.submitApplication(P as never, appDto, new Date(when)),
        ).rejects.toMatchObject({
          code: ErrorCode.FINANCE_STATE_INVALID,
        });
      }
      expect(tx.aid_applications.create).not.toHaveBeenCalled();
    });
  });
});
