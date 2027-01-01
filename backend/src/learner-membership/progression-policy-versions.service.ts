import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { PrismaService } from '../prisma/prisma.service';
import { writeLearnerMembershipAudit } from './learner-membership-audit.helper';
import { membershipResourceNotFound } from './learner-membership-errors.helper';
import { requirePolicyAuthor } from './progression-policy-author.helper';
import {
  POLICY_APPROVER_FAMILY,
  validatePolicyDraft,
  validatePolicyRecord,
  type ProgressionPolicyActor,
  type ProgressionPolicyApproval,
  type ProgressionPolicyDraft,
} from './progression-policy-contract';
import {
  policyEffect,
  sameOpenDraft,
  refusingWithoutEffect,
} from './progression-policy-effect.helper';
import { issuePolicyApprover } from './progression-policy-grants.helper';
import { approveProgressionPolicy } from './progression-policy-publication.helper';
import {
  listPolicyVersions,
  readPolicyVersion,
} from './progression-policy-read.helper';
import { policyVersionRecord } from './progression-policy-record.helper';
import {
  requireDecisionReferences,
  requireDraftReferences,
} from './progression-policy-references.helper';

/** J165: a named person approves another's draft. No release admission. */
@Injectable()
export class ProgressionPolicyVersionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: NamedApproverService,
  ) {}

  draft(actor: ProgressionPolicyActor, input: ProgressionPolicyDraft) {
    return refusingWithoutEffect(async () => {
      validatePolicyDraft(input);
      return policyEffect(this.prisma, actor, {
        operation: 'draft',
        intentId: input.intent_id,
        input: { ...input },
        authorize: (tx) => requirePolicyAuthor(tx, actor, this.approvers),
        recorded: (tx) => this.recordedIntent(tx, actor, input.intent_id),
        work: (tx) => this.writeDraft(tx, actor, input),
      });
    });
  }

  approve(actor: ProgressionPolicyActor, input: ProgressionPolicyApproval) {
    return refusingWithoutEffect(async () => {
      validatePolicyRecord(input);
      return policyEffect(this.prisma, actor, {
        operation: 'approve',
        intentId: input.intent_id,
        input: { ...input },
        // Asked first, so a person who is not named learns about no draft.
        authorize: (tx) =>
          this.approvers.requireNamedApprover(
            actor.organizationId,
            POLICY_APPROVER_FAMILY,
            actor.actorId,
            tx,
          ),
        recorded: (tx) => this.recordedIntent(tx, actor, input.intent_id),
        work: (tx) => this.writeApproval(tx, actor, input),
      });
    });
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

  read(actor: ProgressionPolicyActor, id: string) {
    return refusingWithoutEffect(() =>
      readPolicyVersion(this.prisma, actor, this.approvers, id),
    );
  }

  list(actor: ProgressionPolicyActor, limit = 50, afterVersion = 0) {
    return refusingWithoutEffect(() =>
      listPolicyVersions(
        this.prisma,
        actor,
        this.approvers,
        limit,
        afterVersion,
      ),
    );
  }

  private recordedIntent(
    tx: Prisma.TransactionClient,
    actor: ProgressionPolicyActor,
    intentId: string,
  ) {
    return tx.progression_policy_intents.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        intent_id: intentId,
      },
    });
  }

  private async writeDraft(
    tx: Prisma.TransactionClient,
    actor: ProgressionPolicyActor,
    input: ProgressionPolicyDraft,
  ) {
    const where = {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
    };
    const latest = await tx.progression_policy_versions.findFirst({
      where,
      orderBy: { version: 'desc' },
    });
    if (latest && (await sameOpenDraft(tx, actor, input, latest)))
      return latest;
    await requireDraftReferences(tx, actor, input);
    const row = await tx.progression_policy_versions.create({
      data: {
        ...where,
        version: (latest?.version ?? 0) + 1,
        status: 'draft',
        programme_type: 'school_level',
        effective_from: new Date(input.effective_from),
        effective_to: input.effective_to ? new Date(input.effective_to) : null,
        rule_ref: input.rule_ref,
        required_evidence: input.required_evidence,
        notice_ref: input.notice_ref,
        appeal_ref: input.appeal_ref,
        drafted_by: actor.actorId,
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
    return row;
  }

  private async writeApproval(
    tx: Prisma.TransactionClient,
    actor: ProgressionPolicyActor,
    input: ProgressionPolicyApproval,
  ) {
    const draft = await tx.progression_policy_versions.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        id: input.draft_id,
      },
      select: { drafted_by: true },
    });
    if (!draft) throw membershipResourceNotFound();
    await this.approvers.requireNamedApproverForWork(
      actor.organizationId,
      POLICY_APPROVER_FAMILY,
      actor.actorId,
      draft.drafted_by ? [draft.drafted_by] : [],
      tx,
    );
    await requireDecisionReferences(tx, actor, input);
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
    return row;
  }
}
