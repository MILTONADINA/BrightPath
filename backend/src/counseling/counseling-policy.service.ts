import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import {
  COUNSELING_CAPABILITY,
  CounselingCapabilityService,
} from './counseling-capability.service';
import {
  intentConflict,
  isUniqueViolation,
  versionConflict,
} from './counseling-case-notes.helper';
import {
  policyDenied,
  policyDraftDigest,
  policyDraftForbidden,
  policyDraftNotFound,
  policyPublishDigest,
  toPolicyVersionDto,
} from './counseling-policy.helper';
import {
  CreatePolicyDraftDto,
  PolicyDraftDto,
  PolicyVersionDto,
  PublishPolicyDraftDto,
} from './dto/policy.dto';

const DRAFT_RESOURCE = 'CounselingPolicyDraft';
const VERSION_RESOURCE = 'CounselingPolicyVersion';

/**
 * Counseling policy publication (LB-08): a draft needs the draft capability; one
 * draft publishes once as the next immutable version. Both steps are idempotent
 * per intent and audit in the same transaction. Nothing is published by default.
 */
@Injectable()
export class CounselingPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: CounselingCapabilityService,
  ) {}

  async createDraft(
    actor: CounselingActor,
    dto: CreatePolicyDraftDto,
  ): Promise<PolicyDraftDto> {
    const digest = policyDraftDigest(dto);
    try {
      return await this.writeDraft(actor, dto, digest);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // A concurrent replay committed first: return it, or 409 if different.
      return this.writeDraft(actor, dto, digest);
    }
  }

  private writeDraft(
    actor: CounselingActor,
    dto: CreatePolicyDraftDto,
    digest: string,
  ): Promise<PolicyDraftDto> {
    return this.prisma.$transaction(async (tx) => {
      const org = await tx.organizations.findFirst({
        where: { tenant_id: actor.tenantId, id: dto.organization_id },
        select: { id: true },
      });
      const granted = org
        ? await this.capability.has(
            actor.tenantId,
            org.id,
            actor.actorId,
            COUNSELING_CAPABILITY.POLICY_DRAFT,
          )
        : false;
      if (!org || !granted) {
        policyDenied(this.audit, actor, 'policy.draft');
        throw policyDraftForbidden();
      }
      const prior = await tx.counseling_policy_drafts.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest) throw intentConflict();
        return { id: prior.id, state: 'DRAFT' };
      }
      const row = await tx.counseling_policy_drafts.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: org.id,
          lawful_bases: dto.lawful_bases,
          separation_of_duty_required: dto.separation_of_duty_required,
          drafted_by: actor.actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'CREATE',
          resourceType: DRAFT_RESOURCE,
          changes: { scope: 'policy.draft.created' },
        },
        { tx },
      );
      return { id: row.id, state: 'DRAFT' };
    });
  }

  async publishDraft(
    actor: CounselingActor,
    draftId: string,
    dto: PublishPolicyDraftDto,
  ): Promise<PolicyVersionDto> {
    const digest = policyPublishDigest(draftId, dto);
    try {
      return await this.writePublish(actor, draftId, dto, digest);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // A concurrent publisher took the next version first: retry on the
      // committed state, so a replay returns it and a new publish is refused.
      return this.writePublish(actor, draftId, dto, digest);
    }
  }

  private writePublish(
    actor: CounselingActor,
    draftId: string,
    dto: PublishPolicyDraftDto,
    digest: string,
  ): Promise<PolicyVersionDto> {
    return this.prisma.$transaction(async (tx) => {
      const draft = await tx.counseling_policy_drafts.findFirst({
        where: { tenant_id: actor.tenantId, id: draftId },
      });
      const granted = draft
        ? await this.capability.has(
            actor.tenantId,
            draft.organization_id,
            actor.actorId,
            COUNSELING_CAPABILITY.POLICY_PUBLISH,
          )
        : false;
      if (!draft || !granted) {
        policyDenied(this.audit, actor, 'policy.publish');
        throw policyDraftNotFound();
      }
      const prior = await tx.counseling_policy_versions.findFirst({
        where: { tenant_id: actor.tenantId, publish_intent_id: dto.intent_id },
      });
      if (prior) {
        if (
          prior.publish_digest !== digest ||
          prior.source_draft_id !== draft.id
        )
          throw intentConflict();
        return toPolicyVersionDto(prior);
      }
      const published = await tx.counseling_policy_versions.findFirst({
        where: { tenant_id: actor.tenantId, source_draft_id: draft.id },
        select: { id: true },
      });
      if (published) throw versionConflict();
      const latest = await tx.counseling_policy_versions.aggregate({
        where: {
          tenant_id: actor.tenantId,
          organization_id: draft.organization_id,
        },
        _max: { version: true },
      });
      const row = await tx.counseling_policy_versions.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: draft.organization_id,
          version: (latest._max.version ?? 0) + 1,
          lawful_bases: draft.lawful_bases,
          separation_of_duty_required: draft.separation_of_duty_required,
          published_by: actor.actorId,
          source_draft_id: draft.id,
          approved_by_ref: dto.approved_by_ref,
          publish_intent_id: dto.intent_id,
          publish_digest: digest,
        },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'CREATE',
          resourceType: VERSION_RESOURCE,
          changes: { scope: 'policy.published' },
        },
        { tx },
      );
      return toPolicyVersionDto(row);
    });
  }
}
