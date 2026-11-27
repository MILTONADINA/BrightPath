import { Inject, Injectable } from '@nestjs/common';
import { LMS_DISCUSSION_CAPABILITY } from '../common/capabilities/lms-discussion.capabilities';
import type {
  LmsDiscussionQuarantineDto,
  LmsDiscussionReportDto,
} from './dto/lms-discussion-unlocking.dto';
import {
  LMS_DISCUSSION_CONTRIBUTIONS,
  type LmsDiscussionContributionPort,
} from './lms-discussion-contribution.port';
import {
  assertLmsSeparateModerator,
  lmsContributionForAudience,
} from './lms-discussion-policy.helper';
import {
  LmsDiscussionTransitionEngine,
  type LmsTransitionView,
  lmsTransitionView,
} from './lms-discussion-transition.engine';
import {
  type LmsDiscussionActor,
  lmsInvalidTarget,
  lmsRequestDigest,
} from './lms-discussion-unlocking.helper';

/**
 * Report and quarantine (FR-012, FR-010): distinct versioned
 * transitions, each with its own capability (checked by the route guard for
 * the school), a current audience relationship, a reason as minimum evidence
 * and a base version. Client-side hiding is never moderation: the read path
 * applies these transitions at the server (FR-002).
 */
@Injectable()
export class LmsDiscussionModerationService {
  constructor(
    private readonly engine: LmsDiscussionTransitionEngine,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly port: LmsDiscussionContributionPort,
  ) {}

  /** One report per actor and contribution version; repeats return it. */
  report(
    actor: LmsDiscussionActor,
    contributionId: string,
    dto: LmsDiscussionReportDto,
  ): Promise<LmsTransitionView> {
    const digest = lmsRequestDigest('report', { contributionId, ...dto });
    return this.engine.run(async (tx) => {
      const prior = await this.engine.replay(
        tx,
        actor.tenantId,
        dto.intent_id,
        digest,
      );
      if (prior) return lmsTransitionView(prior);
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
      const same = await tx.lms_discussion_transitions.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: c.organizationId,
          operation: 'report',
          object_kind: 'contribution',
          object_id: c.id,
          base_version: dto.base_version,
          actor_id: actor.actorId,
        },
      });
      if (same) return lmsTransitionView(same);
      const row = await this.engine.append(tx, {
        tenantId: actor.tenantId,
        organizationId: c.organizationId,
        operation: 'report',
        objectKind: 'contribution',
        objectId: c.id,
        scopeRef: c.topicId,
        baseVersion: dto.base_version,
        stateChanging: false,
        actorId: actor.actorId,
        capability: LMS_DISCUSSION_CAPABILITY.REPORT,
        reason: dto.reason,
        evidenceRef: dto.evidence_ref ?? null,
        outcome: {},
        intentId: dto.intent_id,
        requestDigest: digest,
      });
      return lmsTransitionView(row);
    });
  }

  /** Quarantine hides the contribution at the server; its author may not decide. */
  quarantine(
    actor: LmsDiscussionActor,
    contributionId: string,
    dto: LmsDiscussionQuarantineDto,
  ): Promise<LmsTransitionView> {
    const digest = lmsRequestDigest('quarantine', { contributionId, ...dto });
    return this.engine.run(async (tx) => {
      const prior = await this.engine.replay(
        tx,
        actor.tenantId,
        dto.intent_id,
        digest,
      );
      if (prior) return lmsTransitionView(prior);
      const c = await lmsContributionForAudience(
        this.port,
        tx,
        actor,
        contributionId,
      );
      assertLmsSeparateModerator(actor.actorId, c.authorId);
      await this.engine.assertBase(
        tx,
        actor.tenantId,
        c.organizationId,
        'contribution',
        c.id,
        dto.base_version,
      );
      const already = await this.engine.latest(
        tx,
        actor.tenantId,
        c.organizationId,
        'contribution',
        c.id,
        ['quarantine'],
      );
      if (already) lmsInvalidTarget();
      const row = await this.engine.append(tx, {
        tenantId: actor.tenantId,
        organizationId: c.organizationId,
        operation: 'quarantine',
        objectKind: 'contribution',
        objectId: c.id,
        scopeRef: c.topicId,
        baseVersion: dto.base_version,
        stateChanging: true,
        actorId: actor.actorId,
        capability: LMS_DISCUSSION_CAPABILITY.QUARANTINE,
        reason: dto.reason,
        evidenceRef: dto.evidence_ref ?? null,
        outcome: {},
        intentId: dto.intent_id,
        requestDigest: digest,
      });
      return lmsTransitionView(row);
    });
  }
}
