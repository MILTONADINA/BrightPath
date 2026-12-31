import { Inject, Injectable } from '@nestjs/common';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { retentionPlanSuperseded } from './governed-records/lms-governed-in-force.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LmsDiscussionRetentionExecuteDto } from './dto/lms-discussion-unlocking.dto';
import {
  LMS_DISCUSSION_CONTRIBUTIONS,
  type LmsDiscussionContributionPort,
  type LmsTx,
} from './lms-discussion-contribution.port';
import { LmsDiscussionTransitionEngine } from './lms-discussion-transition.engine';
import {
  type LmsDiscussionActor,
  lmsInvalidTarget,
  lmsNotFound,
} from './lms-discussion-unlocking.helper';
import { LMS_OPERATION } from './lms-provenance-operations';

const BATCH = 100;
const PURPOSE = 'discussion_content';
const REDACTED = '[removed under an approved retention plan]';

export interface LmsRetentionRunView {
  plan_id: string;
  completed: number;
  excepted: number;
  remaining: number;
}

type Item = { id: string; item_kind: string; contribution_id: string };
type Outcome = { outcome: 'completed' | 'excepted'; reason: string | null };

/**
 * Retention plan executor (FR-013, US-67.5). Only a separately authorized
 * retention worker may run it, and only over a plan that counsel's matrix
 * approved (LB-08): no period is defaulted here and an unapproved plan is
 * refused. Each run handles at most 100 pending items and records exactly one
 * completed or excepted outcome per item, so a re-run never repeats work.
 * A lawful hold always wins; a sealed safeguarding record is never deleted by
 * an ordinary plan; a contribution's bytes (original and correction copies)
 * are removed but its row stays, so thread integrity is preserved.
 */
@Injectable()
export class LmsDiscussionRetentionService {
  constructor(
    private readonly engine: LmsDiscussionTransitionEngine,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly port: LmsDiscussionContributionPort,
  ) {}

  execute(
    actor: LmsDiscussionActor,
    planId: string,
    dto: LmsDiscussionRetentionExecuteDto,
  ): Promise<LmsRetentionRunView> {
    return this.engine.run(async (tx) => {
      const where = {
        id: planId,
        tenant_id: actor.tenantId,
        organization_id: { in: [...actor.organizationIds] },
      };
      const found = await tx.lms_discussion_retention_plans.findFirst({
        where,
      });
      if (!found) lmsNotFound();
      // Holds and plan versions are published under this lock: take it, then
      // read them, so one committed during the wait is honoured.
      await lockSchoolGrants(tx, actor.tenantId, found.organization_id);
      const plan = await tx.lms_discussion_retention_plans.findFirst({
        where,
      });
      if (!plan) lmsNotFound();
      if (plan.purpose !== PURPOSE) lmsInvalidTarget();
      if (
        plan.status === 'draft' ||
        !plan.approved_at ||
        !plan.policy_ref ||
        (await retentionPlanSuperseded(
          tx,
          actor.tenantId,
          plan.organization_id,
          plan.id,
        ))
      ) {
        throw new DomainException(
          ErrorCode.LMS_RETENTION_PLAN_NOT_APPROVED,
          'The retention plan is not approved.',
        );
      }
      const org = plan.organization_id;
      const items: Item[] =
        await tx.lms_discussion_retention_plan_items.findMany({
          where: {
            tenant_id: actor.tenantId,
            organization_id: org,
            plan_id: plan.id,
            outcomes: { none: {} },
          },
          select: { id: true, item_kind: true, contribution_id: true },
          orderBy: { id: 'asc' },
          take: BATCH,
        });
      let completed = 0;
      for (const item of items) {
        const result = await this.apply(tx, actor.tenantId, org, item);
        if (result.outcome === 'completed') completed += 1;
        await tx.lms_retention_outcomes.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: org,
            plan_id: plan.id,
            plan_item_id: item.id,
            contribution_id: item.contribution_id,
            outcome: result.outcome,
            exception_reason: result.reason,
            executed_by: actor.actorId,
            intent_id: dto.intent_id,
          },
        });
      }
      const remaining = await tx.lms_discussion_retention_plan_items.count({
        where: {
          tenant_id: actor.tenantId,
          organization_id: org,
          plan_id: plan.id,
          outcomes: { none: {} },
        },
      });
      if (remaining === 0) {
        await tx.lms_discussion_retention_plans.updateMany({
          where: {
            id: plan.id,
            tenant_id: actor.tenantId,
            organization_id: org,
          },
          data: {
            status: 'executed',
            executed_at: new Date(),
            operation_id: LMS_OPERATION.discussionRetentionExecute,
          },
        });
      }
      return {
        plan_id: plan.id,
        completed,
        excepted: items.length - completed,
        remaining,
      };
    });
  }

  private async apply(
    tx: LmsTx,
    tenantId: string,
    org: string,
    item: Item,
  ): Promise<Outcome> {
    const hold = await tx.lms_discussion_holds.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: org,
        contribution_id: item.contribution_id,
        released_at: null,
      },
      select: { id: true },
    });
    if (hold) return { outcome: 'excepted', reason: 'hold' };
    if (item.item_kind === 'safeguarding_evidence') {
      return { outcome: 'excepted', reason: 'sealed_partition' };
    }
    if (item.item_kind !== 'contribution')
      return { outcome: 'excepted', reason: 'unknown_kind' };
    const redacted = await this.port.redactContribution(
      tx,
      tenantId,
      org,
      item.contribution_id,
    );
    if (!redacted) return { outcome: 'excepted', reason: 'not_found' };
    await tx.lms_discussion_corrections.updateMany({
      where: {
        tenant_id: tenantId,
        organization_id: org,
        contribution_id: item.contribution_id,
      },
      data: {
        body: REDACTED,
        operation_id: LMS_OPERATION.discussionRetentionExecute,
      },
    });
    return { outcome: 'completed', reason: null };
  }
}
