import { ErrorCode } from '../../common/errors/error-codes';
import type {
  PolicyActor,
  PolicyDeps,
  PolicyEvidence,
} from './governed-policy.ports';
import {
  admitted,
  appendReceipt,
  deny,
  listReceipts,
  requireIndependentApprover,
  requireNamedApprover,
  scopeOf,
  unavailable,
  type PolicyPage,
} from './governed-policy-helper';
import {
  costTarget,
  costValues,
  storedCostValues,
  type CostRequestValues,
  type CostTarget,
} from './cost-approval-helper';
import { receiptValues } from './governed-policy-stored';
import { costStream } from './cost-approval-read.helper';

const FAMILY = 'alumni.cost_owner';

/**
 * J174: a money decision. The requester never approves it, the approver is
 * named by the school, and nothing is edited: later decisions supersede.
 */
export class AlumniCostApprovalService {
  constructor(private readonly deps: PolicyDeps) {}

  async request(actor: PolicyActor, input: PolicyEvidence & CostRequestValues) {
    await admitted(this.deps, actor, `${FAMILY}.request`);
    if (!(await this.deps.ports.canPreparePolicy(actor, FAMILY)))
      await deny(this.deps, actor, 'ALUMNI_POLICY_PREPARER_REQUIRED');
    const payload = costValues(input);
    return appendReceipt(
      this.deps,
      actor,
      {
        ...input,
        stream: `cost-request:${input.intentId}`,
        operation: 'COST_REQUEST',
        expectedVersion: 0,
        subjectId: actor.userId,
        payload: { ...payload },
      },
      () => Promise.resolve(null),
    );
  }

  async approve(
    actor: PolicyActor,
    input: PolicyEvidence & { requestId: string; expectedVersion: number },
    now = new Date(),
  ) {
    await admitted(this.deps, actor, `${FAMILY}.approve`);
    const scope = scopeOf(actor);
    const request =
      await this.deps.prisma.alumni_governed_policy_receipts.findFirst({
        where: { ...scope, id: input.requestId, operation: 'COST_REQUEST' },
      });
    if (!request) return deny(this.deps, actor, ErrorCode.RESOURCE_NOT_FOUND);
    await requireIndependentApprover(this.deps, actor, request, FAMILY);
    const values = storedCostValues(receiptValues(request));
    return appendReceipt(
      this.deps,
      actor,
      {
        ...input,
        stream: costStream(values.purpose, values.channel),
        operation: 'COST_APPROVE',
        subjectId: request.actor_id,
        payload: { ...values, requestId: request.id },
        stamp: { effectiveFrom: now.toISOString() },
      },
      async (tx) => {
        const expiry = values.expiresAt ? new Date(values.expiresAt) : null;
        if (expiry && expiry <= now) unavailable('ALUMNI_POLICY_WINDOW_STALE');
        const row = await tx.alumni_cost_owner_approvals.create({
          data: {
            ...scope,
            purpose: values.purpose,
            channel: values.channel,
            owner_user_id: actor.userId,
            budget_reference: values.budgetReference,
            approved_at: now,
            expires_at: expiry,
          },
        });
        return row.id;
      },
      FAMILY,
    );
  }

  async revoke(
    actor: PolicyActor,
    input: PolicyEvidence & CostTarget & { expectedVersion: number },
    now = new Date(),
  ) {
    await admitted(this.deps, actor, `${FAMILY}.revoke`);
    await requireNamedApprover(this.deps, actor, FAMILY);
    const target = costTarget(input);
    return appendReceipt(
      this.deps,
      actor,
      {
        ...input,
        stream: costStream(target.purpose, target.channel),
        operation: 'COST_REVOKE',
        subjectId: actor.userId,
        payload: { ...target },
        stamp: { effectiveFrom: now.toISOString() },
      },
      (_tx, previous) => {
        if (previous?.operation !== 'COST_APPROVE')
          unavailable('ALUMNI_COST_APPROVAL_NOT_CURRENT');
        return Promise.resolve(previous.target_id);
      },
      FAMILY,
    );
  }

  async list(actor: PolicyActor, page: PolicyPage) {
    await admitted(this.deps, actor, `${FAMILY}.read`);
    return listReceipts(
      this.deps,
      actor,
      FAMILY,
      ['COST_REQUEST', 'COST_APPROVE', 'COST_REVOKE'],
      page,
    );
  }
}
