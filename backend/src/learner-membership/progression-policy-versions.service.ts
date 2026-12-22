import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { roleGrantDigest } from '../auth/role-grants/role-grant-rules.helper';
import { writeLearnerMembershipAudit } from './learner-membership-audit.helper';
import { intentReusedWithDifferentRequest } from './learner-membership-errors.helper';
import { policySnapshot } from './progression-policy-view.helper';
import { policyVersionRecord } from './progression-policy-record.helper';
import {
  POLICY_APPROVE,
  validatePolicyDraft,
  validatePolicyRecord,
  type ProgressionPolicyActor,
  type ProgressionPolicyApproval,
  type ProgressionPolicyDraft,
} from './progression-policy-contract';
import {
  requirePolicyGrant,
  issuePolicyApprover,
} from './progression-policy-grants.helper';
import { approveProgressionPolicy } from './progression-policy-publication.helper';

/** Governed internal producer. No HTTP route, catalogue entry or activation is added. */
@Injectable()
export class ProgressionPolicyVersionsService {
  constructor(private readonly prisma: PrismaService) {}

  async draft(actor: ProgressionPolicyActor, input: ProgressionPolicyDraft) {
    validatePolicyDraft(input);
    return this.effect(
      actor,
      'draft',
      input.intent_id,
      { ...input },
      async (tx) => {
        const where = {
          tenant_id: actor.tenantId,
          organization_id: actor.organizationId,
        };
        const latest = await tx.progression_policy_versions.findFirst({
          where,
          orderBy: { version: 'desc' },
          select: { version: true },
        });
        const row = await tx.progression_policy_versions.create({
          data: {
            ...where,
            version: (latest?.version ?? 0) + 1,
            status: 'draft',
            programme_type: 'school_level',
            effective_from: new Date(input.effective_from),
            effective_to: input.effective_to
              ? new Date(input.effective_to)
              : null,
            rule_ref: input.rule_ref,
            required_evidence: input.required_evidence,
            notice_ref: input.notice_ref,
            appeal_ref: input.appeal_ref,
          },
        });
        await writeLearnerMembershipAudit(
          tx,
          actor,
          'progression.policy.drafted',
          'ProgressionPolicyVersion',
          row.id,
          {
            version: row.version,
            intent_id: input.intent_id,
            ...policyVersionRecord(input, row),
          },
        );
        return policySnapshot(row, input);
      },
    );
  }

  async approve(
    actor: ProgressionPolicyActor,
    input: ProgressionPolicyApproval,
  ) {
    validatePolicyRecord(input);
    return this.effect(
      actor,
      'approve',
      input.intent_id,
      { ...input },
      async (tx) => {
        const row = await approveProgressionPolicy(tx, actor, input);
        await writeLearnerMembershipAudit(
          tx,
          actor,
          'progression.policy.approved',
          'ProgressionPolicyVersion',
          row.id,
          {
            version: row.version,
            base_version_id: input.base_version_id,
            intent_id: input.intent_id,
            ...policyVersionRecord(input, row),
          },
        );
        return policySnapshot(row, input);
      },
    );
  }

  nameApprover(
    actor: ProgressionPolicyActor,
    input: Parameters<typeof issuePolicyApprover>[2],
  ) {
    return withNaturalKeyLock(
      this.prisma,
      'progression-policy-school',
      [actor.tenantId, actor.organizationId],
      (tx) => issuePolicyApprover(tx, actor, input),
    );
  }

  async list(actor: ProgressionPolicyActor, limit = 50, afterVersion = 0) {
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      !Number.isInteger(afterVersion) ||
      afterVersion < 0
    ) {
      throw new ConflictException('Invalid policy page.');
    }
    return this.prisma.$transaction(async (tx) => {
      await requirePolicyGrant(tx, actor, POLICY_APPROVE);
      const rows = await tx.progression_policy_versions.findMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: actor.organizationId,
          version: { gt: afterVersion },
        },
        orderBy: { version: 'asc' },
        take: limit + 1,
      });
      return {
        data: rows.slice(0, limit).map((row) => policySnapshot(row)),
        has_more: rows.length > limit,
      };
    });
  }

  private effect(
    actor: ProgressionPolicyActor,
    operation: 'draft' | 'approve',
    intentId: string,
    input: Record<string, unknown>,
    work: (tx: Prisma.TransactionClient) => Promise<Prisma.InputJsonObject>,
  ) {
    return withNaturalKeyLock(
      this.prisma,
      'progression-policy-school',
      [actor.tenantId, actor.organizationId],
      async (tx) => {
        await requirePolicyGrant(tx, actor, POLICY_APPROVE);
        const where = {
          tenant_id: actor.tenantId,
          organization_id: actor.organizationId,
        };
        const digest = roleGrantDigest(operation, {
          ...input,
          actor_id: actor.actorId,
        });
        const replay = await tx.progression_policy_intents.findFirst({
          where: { ...where, intent_id: intentId },
        });
        if (replay) {
          if (
            replay.actor_id !== actor.actorId ||
            replay.request_digest !== digest ||
            replay.operation !== operation
          ) {
            throw intentReusedWithDifferentRequest();
          }
          return replay.result;
        }
        const result = await work(tx);
        await tx.progression_policy_intents.create({
          data: {
            ...where,
            actor_id: actor.actorId,
            intent_id: intentId,
            operation,
            request_digest: digest,
            result,
          },
        });
        return result;
      },
    );
  }
}
