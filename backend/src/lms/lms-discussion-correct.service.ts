import { Inject, Injectable } from '@nestjs/common';
import { LMS_DISCUSSION_CAPABILITY } from '../common/capabilities/lms-discussion.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LmsDiscussionCorrectDto } from './dto/lms-discussion-unlocking.dto';
import {
  LMS_DISCUSSION_CONTRIBUTIONS,
  type LmsDiscussionContributionPort,
} from './lms-discussion-contribution.port';
import { lmsContributionForAudience } from './lms-discussion-policy.helper';
import {
  LmsDiscussionTransitionEngine,
  type LmsTransitionView,
  lmsTransitionView,
} from './lms-discussion-transition.engine';
import {
  type LmsDiscussionActor,
  assertLmsSafeText,
  lmsRequestDigest,
} from './lms-discussion-unlocking.helper';
import { LMS_OPERATION } from './lms-provenance-operations';

/**
 * Author correction (FR-005): appends a new version with the author's body;
 * the original contribution and every earlier correction are kept (lineage).
 */
@Injectable()
export class LmsDiscussionCorrectService {
  constructor(
    private readonly engine: LmsDiscussionTransitionEngine,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly port: LmsDiscussionContributionPort,
  ) {}

  correct(
    actor: LmsDiscussionActor,
    contributionId: string,
    dto: LmsDiscussionCorrectDto,
  ): Promise<LmsTransitionView> {
    const digest = lmsRequestDigest('correct', { contributionId, ...dto });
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
      if (c.authorId !== actor.actorId) {
        throw new DomainException(
          ErrorCode.LMS_DISCUSSION_NOT_AUTHOR,
          'Only the author may correct this contribution.',
        );
      }
      const body = assertLmsSafeText(dto.body);
      await this.engine.assertBase(
        tx,
        actor.tenantId,
        c.organizationId,
        'contribution',
        c.id,
        dto.base_version,
      );
      const row = await this.engine.append(tx, {
        tenantId: actor.tenantId,
        organizationId: c.organizationId,
        operation: 'correct',
        objectKind: 'contribution',
        objectId: c.id,
        scopeRef: c.topicId,
        baseVersion: dto.base_version,
        stateChanging: true,
        actorId: actor.actorId,
        capability: LMS_DISCUSSION_CAPABILITY.CORRECT,
        reason: dto.reason,
        evidenceRef: dto.evidence_ref ?? null,
        outcome: {},
        intentId: dto.intent_id,
        requestDigest: digest,
      });
      await tx.lms_discussion_corrections.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: c.organizationId,
          contribution_id: c.id,
          version: row.result_version,
          supersedes_version: dto.base_version,
          transition_id: row.id,
          operation_id: LMS_OPERATION.discussionCorrect,
          body,
          created_by: actor.actorId,
        },
      });
      return lmsTransitionView(row);
    });
  }
}
