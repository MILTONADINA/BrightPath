import { Injectable } from '@nestjs/common';
import type { finance_approval_policies, finance_approval_policy_approvals } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsApprovalPolicyResponseDto,
  FinanceAdjustmentsCollectionPolicyResponseDto,
  FinanceAdjustmentsIntentOnlyDto,
  FinanceAdjustmentsPrepareApprovalPolicyDto,
  FinanceAdjustmentsPrepareCollectionPolicyDto,
} from './dto/finance-adjustments-policy.dto';
import { toMinorUnits } from './finance-adjustments-money.helper';
import { commitOnce, semanticDigest, writeFinanceAdjustmentsAudit } from './finance-adjustments-intent.helper';
import { leafWhere, notInScope } from './finance-adjustments-scope.helper';

type PolicyRow = finance_approval_policies & { approval: finance_approval_policy_approvals | null };

/**
 * Approval-threshold policy (FR-024, US-18.5) and collection-action policy
 * drafts (FR-013, FR-025). Collection policies have NO activation operation:
 * penalties, restrictions, automatic allocation, collection, write-off and
 * reminders stay disabled by default and a draft never acts.
 */
@Injectable()
export class FinancePoliciesService {
  constructor(private readonly prisma: PrismaService) {}

  async prepareApproval(
    p: FinanceAdjustmentsPrincipal,
    dto: FinanceAdjustmentsPrepareApprovalPolicyDto,
  ): Promise<FinanceAdjustmentsApprovalPolicyResponseDto> {
    const limit = toMinorUnits(dto.single_approver_limit, dto.currency);
    const digest = semanticDigest(p, dto);
    const find = () =>
      this.prisma.finance_approval_policies.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
        include: { approval: true },
      });
    const { fact, replayed } = await commitOnce<PolicyRow>(digest, find, () =>
      this.prisma.$transaction(async (tx) => {
        const latest = await tx.finance_approval_policies.findFirst({
          where: { ...leafWhere(p), currency: dto.currency },
          orderBy: { version: 'desc' },
          select: { version: true },
        });
        const row = await tx.finance_approval_policies.create({
          data: {
            ...leafWhere(p),
            currency: dto.currency,
            version: (latest?.version ?? 0) + 1,
            single_approver_limit_minor: limit,
            aggregation_window_days: dto.aggregation_window_days,
            effective_from: new Date(dto.effective_from),
            policy_source_ref: dto.policy_source_ref,
            prepared_by: p.actorId,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          include: { approval: true },
        });
        await writeFinanceAdjustmentsAudit(tx, p, 'finance.policy.changed', 'finance_approval_policy', row.id, dto.intent_id);
        return row;
      }),
    );
    return this.toResponse(fact, replayed);
  }

  async approveApproval(
    p: FinanceAdjustmentsPrincipal,
    id: string,
    dto: FinanceAdjustmentsIntentOnlyDto,
  ): Promise<FinanceAdjustmentsApprovalPolicyResponseDto> {
    const digest = semanticDigest(p, dto, id);
    const find = () =>
      this.prisma.finance_approval_policy_approvals.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
    await commitOnce(
      digest,
      find,
      () =>
        this.prisma.$transaction(async (tx) => {
          const policy = await tx.finance_approval_policies.findFirst({
            where: { id, ...leafWhere(p) },
            include: { approval: true },
          });
          if (!policy) throw notInScope();
          if (policy.approval) {
            throw new DomainException(ErrorCode.FINANCE_STATE_INVALID, 'Policy already approved');
          }
          if (policy.prepared_by === p.actorId) {
            throw new DomainException(ErrorCode.FINANCE_SAME_ACTOR, 'The preparer cannot approve this policy');
          }
          const approval = await tx.finance_approval_policy_approvals.create({
            data: {
              ...leafWhere(p),
              policy_id: policy.id,
              approved_by: p.actorId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
          await writeFinanceAdjustmentsAudit(tx, p, 'finance.policy.changed', 'finance_approval_policy', policy.id, dto.intent_id);
          return approval;
        }),
      ErrorCode.FINANCE_STATE_INVALID,
    );
    const row = await this.prisma.finance_approval_policies.findFirst({
      where: { id, ...leafWhere(p) },
      include: { approval: true },
    });
    if (!row) throw notInScope();
    return this.toResponse(row, false);
  }

  async prepareCollection(
    p: FinanceAdjustmentsPrincipal,
    dto: FinanceAdjustmentsPrepareCollectionPolicyDto,
  ): Promise<FinanceAdjustmentsCollectionPolicyResponseDto> {
    const digest = semanticDigest(p, dto);
    const find = () =>
      this.prisma.finance_collection_policies.findFirst({
        where: { ...leafWhere(p), intent_id: dto.intent_id },
      });
    const { fact, replayed } = await commitOnce(digest, find, () =>
      this.prisma.$transaction(async (tx) => {
        const latest = await tx.finance_collection_policies.findFirst({
          where: { ...leafWhere(p), action_kind: dto.action_kind },
          orderBy: { version: 'desc' },
          select: { version: true },
        });
        const row = await tx.finance_collection_policies.create({
          data: {
            ...leafWhere(p),
            action_kind: dto.action_kind,
            version: (latest?.version ?? 0) + 1,
            basis_ref: dto.basis_ref,
            notice_ref: dto.notice_ref,
            hardship_ref: dto.hardship_ref,
            dispute_ref: dto.dispute_ref,
            cost_ref: dto.cost_ref,
            prepared_by: p.actorId,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
        });
        await writeFinanceAdjustmentsAudit(tx, p, 'finance.policy.changed', 'finance_collection_policy', row.id, dto.intent_id);
        return row;
      }),
    );
    return { id: fact.id, action_kind: fact.action_kind, version: fact.version, state: 'draft', replayed };
  }

  private toResponse(row: PolicyRow, replayed: boolean): FinanceAdjustmentsApprovalPolicyResponseDto {
    return {
      id: row.id,
      currency: row.currency,
      version: row.version,
      single_approver_limit_minor: row.single_approver_limit_minor.toString(),
      aggregation_window_days: row.aggregation_window_days,
      effective_from: row.effective_from.toISOString(),
      state: row.approval ? 'approved' : 'pending_approval',
      replayed,
    };
  }
}
