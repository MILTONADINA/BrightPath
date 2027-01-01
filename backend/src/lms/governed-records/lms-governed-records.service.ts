import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  LMS_DISCUSSION_CONTRIBUTIONS,
  type LmsDiscussionContributionPort,
} from '../lms-discussion-contribution.port';
import { LMS_OFFLINE_PROFILE } from '../lms-offline-profile';
import type { LmsOfflineProfile } from '../../common/graph-lms-offline-experience-policy-helper';
import {
  LmsGovernedAuthority,
  type GovernedRequest,
} from './lms-governed-authority';
import { chainHead, pendingDraft } from './lms-governed-draft.helper';
import { project } from './lms-governed-projection';
import {
  type GovernedDraftInput,
  type GovernedFamily,
} from './lms-governed-records.contract';
import {
  appendRecord,
  digestOf,
  lockedWrite,
  replayedRecord,
  subjectOf,
} from './lms-governed-records.store';
import { governedView } from './lms-governed-records.view';
import { refuse } from './lms-governed-refusal';
import {
  assertAction,
  assertContributions,
  chainOf,
} from './lms-governed-rules';

export interface GovernedPublishInput {
  schoolId: string;
  intentId: string;
  /** The version the publisher read on the screen. */
  version: number;
}

/**
 * One lifecycle for the three governed record kinds: a named holder drafts, a
 * different named approver publishes the newest draft they read, and every
 * record is appended. Authority is read inside the writing transaction, before
 * the stored answer of a repeated intent is returned.
 */
@Injectable()
export class LmsGovernedRecordsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authority: LmsGovernedAuthority,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly contributions: LmsDiscussionContributionPort,
    @Inject(LMS_OFFLINE_PROFILE) private readonly profile: LmsOfflineProfile,
  ) {}

  async draft(
    request: GovernedRequest,
    family: GovernedFamily,
    input: GovernedDraftInput & { schoolId: string },
  ) {
    const actor = await this.authority.actor(
      this.prisma,
      request,
      input.schoolId,
    );
    const { intentId, baseVersion, action, reason } = input;
    // The proof profile is the server's own; no caller names one.
    const asked =
      family === 'offline-quiz-proofs'
        ? { ...input, profileId: this.profile.id }
        : input;
    const digest = digestOf(actor, [
      'draft',
      family,
      baseVersion,
      action,
      reason,
      input.contributionId,
      input.planKey,
      input.policyRef,
      input.items?.map((item) => [item.kind, item.contributionId]),
      input.proofKind,
      input.receiptRef,
    ]);
    return lockedWrite(this.prisma, actor, async (tx) => {
      await this.authority.requireDrafter(tx, actor, family);
      const replay = await replayedRecord(tx, actor, intentId, digest);
      if (replay) return governedView(replay);
      const { chainId, subject } = chainOf(family, asked, baseVersion);
      const head = await chainHead(tx, actor, family, chainId);
      if ((head?.version_no ?? 0) !== baseVersion)
        refuse('LMS.GOVERNED.BASE_VERSION_STALE');
      assertAction(family, action, head);
      await assertContributions(
        tx,
        this.contributions,
        { ...actor, personId: '' },
        subject,
      );
      return governedView(
        await appendRecord(tx, actor, family, subject, {
          stage: 'draft',
          chain_id: chainId,
          version_no: baseVersion + 1,
          action,
          reason,
          drafter_id: actor.personId,
          intent_id: intentId,
          request_digest: digest,
        }),
      );
    });
  }

  async publish(
    request: GovernedRequest,
    family: GovernedFamily,
    draftId: string,
    input: GovernedPublishInput,
  ) {
    const actor = await this.authority.actor(
      this.prisma,
      request,
      input.schoolId,
    );
    const digest = digestOf(actor, ['publish', family, draftId, input.version]);
    return lockedWrite(this.prisma, actor, async (tx) => {
      await this.authority.requireApprover(tx, actor, family);
      const replay = await replayedRecord(tx, actor, input.intentId, digest);
      if (replay) return governedView(replay);
      const draft = await pendingDraft(tx, actor, family, draftId);
      if (draft.version_no !== input.version)
        refuse('LMS.GOVERNED.BASE_VERSION_STALE');
      const head = await chainHead(tx, actor, family, draft.chain_id);
      if ((head?.version_no ?? 0) !== draft.version_no - 1)
        refuse('LMS.GOVERNED.BASE_VERSION_STALE');
      assertAction(family, draft.action, head);
      const subject = subjectOf(draft);
      await assertContributions(tx, this.contributions, actor, subject);
      const recordRef = await project(
        tx,
        family,
        actor,
        draft.action,
        subject,
        { draftId, headRef: head?.record_ref ?? null, now: new Date() },
      );
      return governedView(
        await appendRecord(tx, actor, family, subject, {
          stage: 'published',
          chain_id: draft.chain_id,
          version_no: draft.version_no,
          action: draft.action,
          reason: draft.reason,
          drafter_id: draft.drafter_id,
          publisher_id: actor.personId,
          draft_id: draft.id,
          record_ref: recordRef,
          intent_id: input.intentId,
          request_digest: digest,
        }),
      );
    });
  }
}
