import { FinancePoliciesService } from '../finance-policies.service';
import {
  prismaMock,
  principal,
  APPROVER,
  INTENT,
  INTENT_2,
} from './row-fixtures';

const POLICY = '16161616-1616-4161-8161-161616161616';

describe('US-18.5 approval thresholds only from reviewed policy', () => {
  it('a prepared policy is not approved until a different actor approves it', async () => {
    const prisma = prismaMock();
    prisma.finance_approval_policies.create.mockResolvedValue({
      id: POLICY,
      currency: 'KES',
      version: 1,
      single_approver_limit_minor: 500000n,
      aggregation_window_days: 30,
      effective_from: new Date('2026-12-01T00:00:00Z'),
      approval: null,
      request_digest: 'x',
    });
    const svc = new FinancePoliciesService(prisma as never);
    const res = await svc.prepareApproval(principal(), {
      intent_id: INTENT,
      currency: 'KES',
      single_approver_limit: '5000.00',
      aggregation_window_days: 30,
      effective_from: '2026-12-01T00:00:00Z',
      policy_source_ref: 'board minute 12',
    });
    expect(res.state).toBe('pending_approval');
    prisma.finance_approval_policies.findFirst.mockResolvedValue({
      id: POLICY,
      prepared_by: principal().actorId,
      approval: null,
    });
    await expect(
      svc.approveApproval(principal(), POLICY, { intent_id: INTENT_2 }),
    ).rejects.toMatchObject({ status: 403 });
    prisma.finance_approval_policy_approvals.create.mockResolvedValue({
      id: 'a',
      request_digest: 'x',
    });
    prisma.finance_approval_policies.findFirst.mockResolvedValue({
      id: POLICY,
      currency: 'KES',
      version: 1,
      single_approver_limit_minor: 500000n,
      aggregation_window_days: 30,
      effective_from: new Date('2026-12-01T00:00:00Z'),
      prepared_by: principal().actorId,
      approval: null,
    });
    await svc.approveApproval(principal({ actorId: APPROVER }), POLICY, {
      intent_id: INTENT_2,
    });
    expect(
      prisma.finance_approval_policy_approvals.create,
    ).toHaveBeenCalledTimes(1);
  });
});
