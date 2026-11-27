import { ErrorCode } from '../common/errors/error-codes';

jest.mock('./finance-adjustments-intent.helper', () => ({
  ...jest.requireActual('./finance-adjustments-intent.helper'),
  writeFinanceAdjustmentsAudit: jest.fn().mockResolvedValue(undefined),
}));
import { writeFinanceAdjustmentsAudit } from './finance-adjustments-intent.helper';
import { FinancePoliciesService } from './finance-policies.service';

const P = {
  tenantId: 'ten-1',
  organizationId: 'org-1',
  actorId: 'approver',
  operationId: 'op',
};
const LEAF = { tenant_id: 'ten-1', organization_id: 'org-1' };
const DTO = { intent_id: 'i1' } as never;

const policyRow = (over: Record<string, unknown> = {}) => ({
  id: 'pol-1',
  currency: 'USD',
  version: 2,
  single_approver_limit_minor: 5000n,
  aggregation_window_days: 30,
  effective_from: new Date('2026-01-01T00:00:00Z'),
  approval: null,
  prepared_by: 'preparer',
  ...over,
});

function build() {
  const tx = {
    finance_approval_policies: { findFirst: jest.fn() },
    finance_approval_policy_approvals: {
      create: jest.fn().mockResolvedValue({ id: 'ap-1' }),
    },
  };
  const prisma = {
    finance_approval_policy_approvals: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    finance_approval_policies: { findFirst: jest.fn() },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { tx, prisma, svc: new FinancePoliciesService(prisma as never) };
}

describe('FinancePoliciesService.approveApproval', () => {
  beforeEach(() => jest.clearAllMocks());

  it('approves a pending policy prepared by someone else, audits it, and reports approved', async () => {
    const { tx, prisma, svc } = build();
    tx.finance_approval_policies.findFirst.mockResolvedValue(policyRow());
    prisma.finance_approval_policies.findFirst.mockResolvedValue(
      policyRow({ approval: { id: 'ap-1' } }),
    );
    const out = await svc.approveApproval(P as never, 'pol-1', DTO);
    expect(
      tx.finance_approval_policies.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'pol-1', ...LEAF });
    expect(
      tx.finance_approval_policy_approvals.create.mock.calls[0][0].data,
    ).toEqual(
      expect.objectContaining({
        ...LEAF,
        policy_id: 'pol-1',
        approved_by: 'approver',
        intent_id: 'i1',
      }),
    );
    expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledWith(
      tx,
      P,
      'finance.policy.changed',
      'finance_approval_policy',
      'pol-1',
      'i1',
    );
    expect(out).toEqual(
      expect.objectContaining({
        id: 'pol-1',
        state: 'approved',
        single_approver_limit_minor: '5000',
        replayed: false,
      }),
    );
  });

  it('hides a policy outside the leaf, refuses re-approval and self-approval', async () => {
    const { tx, svc } = build();
    tx.finance_approval_policies.findFirst.mockResolvedValue(null);
    await expect(
      svc.approveApproval(P as never, 'x', DTO),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND });
    tx.finance_approval_policies.findFirst.mockResolvedValue(
      policyRow({ approval: { id: 'ap' } }),
    );
    await expect(
      svc.approveApproval(P as never, 'pol-1', DTO),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_STATE_INVALID });
    tx.finance_approval_policies.findFirst.mockResolvedValue(
      policyRow({ prepared_by: 'approver' }),
    );
    await expect(
      svc.approveApproval(P as never, 'pol-1', DTO),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_SAME_ACTOR });
    expect(tx.finance_approval_policy_approvals.create).not.toHaveBeenCalled();
  });

  it('hides the policy if it disappears after approval', async () => {
    const { tx, prisma, svc } = build();
    tx.finance_approval_policies.findFirst.mockResolvedValue(policyRow());
    prisma.finance_approval_policies.findFirst.mockResolvedValue(null);
    await expect(
      svc.approveApproval(P as never, 'pol-1', DTO),
    ).rejects.toMatchObject({ code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND });
  });
});
