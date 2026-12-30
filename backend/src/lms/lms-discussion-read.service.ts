import { Inject, Injectable } from '@nestjs/common';
import type { LmsDiscussionCapabilityId } from '../common/capabilities/lms-discussion.capabilities';
import type { LmsDiscussionThreadQueryDto } from './dto/lms-discussion-unlocking.dto';
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import {
  LMS_DISCUSSION_CONTRIBUTIONS,
  type LmsDiscussionContributionPort,
  type LmsTx,
} from './lms-discussion-contribution.port';
import {
  type LmsDiscussionPolicy,
  currentLmsDiscussionPolicy,
  lmsContributionForAudience,
} from './lms-discussion-policy.helper';
import {
  LMS_THREAD_MAX_FACTS,
  type LmsThreadContributionView,
  type LmsThreadStateView,
  decorateLmsThreadItems,
  lmsCurrentEndorsers,
  lmsThreadState,
  lmsViewerCapabilities,
  loadLmsLatestCorrections,
  loadLmsThreadFacts,
} from './lms-discussion-thread-view.helper';
import { LmsDiscussionTransitionEngine } from './lms-discussion-transition.engine';
import {
  type LmsDiscussionActor,
  lmsInvalidTarget,
  lmsNotFound,
  lmsPageSize,
} from './lms-discussion-unlocking.helper';
import { projectLmsThread } from './lms-discussion-visibility.helper';

export interface LmsThreadPage {
  items: LmsThreadContributionView[];
  next_cursor: { after_created_at: string; after_id: string } | null;
  /** Exact feature-67 thread capabilities held in this school ([] by default). */
  viewer_capabilities: LmsDiscussionCapabilityId[];
  thread: LmsThreadStateView;
}

/**
 * Thread read (FR-002, FR-008, FR-010, SC-004; US-67.3, US-67.4): the direct
 * API applies the authoritative moderation state, so a contribution the
 * server withholds is never served, whatever the browser does. The reader
 * must hold the read capability and be in the current audience; a draft topic
 * is not found. Safeguarding evidence is never joined here. Keyset-paged, at
 * most 100 rows. The response also carries the caller's exact capabilities
 * for this thread, the lock state and topic version, and, to the affected
 * author or an authorized moderator only, a safe moderation summary and the
 * participant version (projection in lms-discussion-thread-view.helper.ts).
 */
@Injectable()
export class LmsDiscussionReadService {
  constructor(
    private readonly engine: LmsDiscussionTransitionEngine,
    private readonly capability: LmsDiscussionCapabilityService,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly port: LmsDiscussionContributionPort,
  ) {}

  thread(
    actor: LmsDiscussionActor,
    topicId: string,
    query: LmsDiscussionThreadQueryDto,
  ): Promise<LmsThreadPage> {
    const limit = lmsPageSize(query.limit);
    const after =
      query.after_created_at && query.after_id
        ? { createdAt: new Date(query.after_created_at), id: query.after_id }
        : null;
    return this.engine.run(async (tx) => {
      const topic = await lmsContributionForAudience(
        this.port,
        tx,
        actor,
        topicId,
      );
      if (topic.id !== topic.topicId) lmsInvalidTarget();
      const tenantId = actor.tenantId;
      const org = topic.organizationId;
      const pub = await this.engine.latest(
        tx,
        tenantId,
        org,
        'topic',
        topic.id,
        ['draft', 'publish'],
      );
      if (pub?.operation === 'draft') lmsNotFound();
      const rows = await this.port.listThread(
        tx,
        tenantId,
        org,
        topic.id,
        after,
        limit,
      );
      const ids = rows.map((r) => r.id);
      const facts = await loadLmsThreadFacts(tx, tenantId, org, ids);
      const corrections = await loadLmsLatestCorrections(
        tx,
        tenantId,
        org,
        ids,
      );
      const policy = await currentLmsDiscussionPolicy(tx, tenantId, org);
      const withheld = await this.withheldDescendants(
        tenantId,
        org,
        topic.id,
        policy,
        tx,
      );
      const endorsers = await lmsCurrentEndorsers(
        this.capability,
        tenantId,
        org,
        facts,
      );
      const projected = projectLmsThread({
        rows,
        facts,
        corrections,
        withheldDescendants: withheld,
        currentEndorsers: endorsers,
      });
      const viewerCapabilities = await lmsViewerCapabilities(
        this.capability,
        tenantId,
        org,
        actor.actorId,
      );
      const items = await decorateLmsThreadItems({
        tx,
        tenantId,
        organizationId: org,
        topicId: topic.id,
        viewerId: actor.actorId,
        viewerCapabilities,
        policy,
        items: projected,
      });
      const thread = await lmsThreadState(
        this.engine,
        tx,
        tenantId,
        org,
        topic,
      );
      const last = rows[rows.length - 1];
      return {
        items,
        next_cursor:
          rows.length === limit && last
            ? {
                after_created_at: last.createdAt.toISOString(),
                after_id: last.id,
              }
            : null,
        viewer_capabilities: viewerCapabilities,
        thread,
      };
    });
  }

  /**
   * Descendants of quarantined contributions, withheld unless the school's
   * signed policy declares that quarantine does not extend to them. With no
   * signed policy value the narrower disclosure (withhold) applies.
   */
  private async withheldDescendants(
    tenantId: string,
    org: string,
    topicId: string,
    policy: LmsDiscussionPolicy | null,
    tx: LmsTx,
  ): Promise<Set<string>> {
    if (policy?.quarantineHidesDescendants === false) return new Set();
    const quarantined = await tx.lms_discussion_transitions.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: org,
        operation: 'quarantine',
        object_kind: 'contribution',
        scope_ref: topicId,
      },
      select: { object_id: true },
      take: LMS_THREAD_MAX_FACTS,
    });
    const roots = quarantined.map((q) => q.object_id);
    return new Set(await this.port.descendantsOf(tx, tenantId, org, roots));
  }
}
