import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { LMS_DISCUSSION_CAPABILITY } from '../common/capabilities/lms-discussion.capabilities';
import type { LmsDiscussionEscalateDto } from './dto/lms-discussion-unlocking.dto';
import {
  LMS_DISCUSSION_CONTRIBUTIONS,
  type LmsDiscussionContributionPort,
} from './lms-discussion-contribution.port';
import { lmsContributionForAudience } from './lms-discussion-policy.helper';
import {
  LmsDiscussionTransitionEngine,
  type LmsTransitionRow,
} from './lms-discussion-transition.engine';
import {
  type LmsDiscussionActor,
  lmsRequestDigest,
} from './lms-discussion-unlocking.helper';
import { LMS_OPERATION } from './lms-provenance-operations';

/** The only thing an escalation returns: an opaque case id. */
export interface LmsSafeguardingCaseView {
  case_id: string;
  transition_id: string;
}

function caseView(row: LmsTransitionRow): LmsSafeguardingCaseView {
  const outcome = (row.outcome ?? {}) as { case_id?: string };
  return { case_id: outcome.case_id ?? '', transition_id: row.id };
}

/**
 * Safeguarding escalation (FR-007). The reason and the note are written only
 * to the sealed `lms_safeguarding_evidence` partition; the ordinary transition
 * row carries no reason and no evidence reference, only the opaque case id, so
 * ordinary reads, counters and exports never include safeguarding detail. The
 * partition has no read route here: reading it needs the distinct
 * safeguarding-read capability and an audited path that LB-08 has not yet
 * approved.
 */
@Injectable()
export class LmsDiscussionSafeguardingService {
  constructor(
    private readonly engine: LmsDiscussionTransitionEngine,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly port: LmsDiscussionContributionPort,
  ) {}

  escalate(
    actor: LmsDiscussionActor,
    contributionId: string,
    dto: LmsDiscussionEscalateDto,
  ): Promise<LmsSafeguardingCaseView> {
    const digest = lmsRequestDigest('escalate', { contributionId, ...dto });
    return this.engine.run(async (tx) => {
      const prior = await this.engine.replay(
        tx,
        actor.tenantId,
        dto.intent_id,
        digest,
      );
      if (prior) return caseView(prior);
      const c = await lmsContributionForAudience(
        this.port,
        tx,
        actor,
        contributionId,
      );
      await this.engine.assertBase(
        tx,
        actor.tenantId,
        c.organizationId,
        'contribution',
        c.id,
        dto.base_version,
      );
      const caseId = randomUUID();
      const row = await this.engine.append(tx, {
        tenantId: actor.tenantId,
        organizationId: c.organizationId,
        operation: 'escalate',
        objectKind: 'contribution',
        objectId: c.id,
        scopeRef: c.topicId,
        baseVersion: dto.base_version,
        stateChanging: false,
        actorId: actor.actorId,
        capability: LMS_DISCUSSION_CAPABILITY.ESCALATE,
        reason: null,
        evidenceRef: null,
        outcome: { case_id: caseId },
        intentId: dto.intent_id,
        requestDigest: digest,
      });
      await tx.lms_safeguarding_evidence.create({
        data: {
          id: caseId,
          tenant_id: actor.tenantId,
          organization_id: c.organizationId,
          contribution_id: c.id,
          contribution_version: dto.base_version,
          transition_id: row.id,
          operation_id: LMS_OPERATION.discussionSafeguard,
          reason: dto.reason,
          evidence_ref: dto.evidence_ref ?? null,
          note: dto.safeguarding_note,
          created_by: actor.actorId,
        },
      });
      return caseView(row);
    });
  }
}
