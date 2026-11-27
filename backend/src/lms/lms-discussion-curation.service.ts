import { Inject, Injectable } from '@nestjs/common';
import { LMS_DISCUSSION_CAPABILITY } from '../common/capabilities/lms-discussion.capabilities';
import type {
  LmsDiscussionEndorseDto,
  LmsDiscussionPinDto,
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
  type LmsDiscussionOperation,
  LmsDiscussionTransitionEngine,
  type LmsTransitionView,
  lmsTransitionView,
} from './lms-discussion-transition.engine';
import {
  type LmsDiscussionActor,
  lmsInvalidTarget,
  lmsRequestDigest,
} from './lms-discussion-unlocking.helper';

type CurationDto = LmsDiscussionPinDto | LmsDiscussionEndorseDto;

/**
 * Pin and endorse (FR-009, FR-006): attributable, versioned transitions,
 * never mutable Booleans, each behind its own capability (lock and reopen
 * live in LmsDiscussionLockService). Pinning grants no content authority:
 * the read path never serves a pinned contribution that is quarantined or out
 * of the reader's audience. An endorsement names one exact contribution
 * version; a later correction, quarantine or loss of the endorser's capability
 * invalidates the projection while the transition itself is retained.
 */
@Injectable()
export class LmsDiscussionCurationService {
  constructor(
    private readonly engine: LmsDiscussionTransitionEngine,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly port: LmsDiscussionContributionPort,
  ) {}

  pin(
    actor: LmsDiscussionActor,
    contributionId: string,
    dto: LmsDiscussionPinDto,
  ) {
    return this.contributionTransition(actor, contributionId, dto, 'pin');
  }

  endorse(
    actor: LmsDiscussionActor,
    contributionId: string,
    dto: LmsDiscussionEndorseDto,
  ) {
    return this.contributionTransition(actor, contributionId, dto, 'endorse');
  }

  private contributionTransition(
    actor: LmsDiscussionActor,
    contributionId: string,
    dto: CurationDto,
    operation: 'pin' | 'endorse',
  ): Promise<LmsTransitionView> {
    const digest = lmsRequestDigest(operation, { contributionId, ...dto });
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
      if (operation === 'endorse') {
        if (c.id === c.topicId) lmsInvalidTarget();
        assertLmsSeparateModerator(actor.actorId, c.authorId);
      }
      const blocking: LmsDiscussionOperation[] = ['quarantine', operation];
      const existing = await this.engine.latest(
        tx,
        actor.tenantId,
        c.organizationId,
        'contribution',
        c.id,
        blocking,
      );
      await this.engine.assertBase(
        tx,
        actor.tenantId,
        c.organizationId,
        'contribution',
        c.id,
        dto.base_version,
      );
      if (existing?.operation === 'quarantine') lmsInvalidTarget();
      if (existing && operation === 'pin') lmsInvalidTarget();
      const row = await this.engine.append(tx, {
        tenantId: actor.tenantId,
        organizationId: c.organizationId,
        operation,
        objectKind: 'contribution',
        objectId: c.id,
        scopeRef: c.topicId,
        baseVersion: dto.base_version,
        stateChanging: true,
        actorId: actor.actorId,
        capability:
          operation === 'pin'
            ? LMS_DISCUSSION_CAPABILITY.PIN
            : LMS_DISCUSSION_CAPABILITY.ENDORSE,
        reason: dto.reason,
        evidenceRef: dto.evidence_ref ?? null,
        outcome: { contribution_version: dto.base_version },
        intentId: dto.intent_id,
        requestDigest: digest,
      });
      return lmsTransitionView(row);
    });
  }
}
