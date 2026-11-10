import { Inject, Injectable } from '@nestjs/common';
import { LMS_DISCUSSION_CAPABILITY } from '../common/capabilities/lms-discussion.capabilities';
import type { LmsDiscussionThreadQueryDto } from './dto/lms-discussion-unlocking.dto';
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import {
  LMS_DISCUSSION_CONTRIBUTIONS,
  type LmsDiscussionContributionPort,
  type LmsTx,
} from './lms-discussion-contribution.port';
import {
  currentLmsDiscussionPolicy,
  lmsContributionForAudience,
} from './lms-discussion-policy.helper';
import { LmsDiscussionTransitionEngine } from './lms-discussion-transition.engine';
import {
  type LmsDiscussionActor,
  lmsInvalidTarget,
  lmsNotFound,
  lmsPageSize,
} from './lms-discussion-unlocking.helper';
import {
  type LmsContributionView,
  projectLmsThread,
} from './lms-discussion-visibility.helper';

const FACT_OPERATIONS = ['quarantine', 'pin', 'endorse', 'correct', 'reply'];
const MAX_FACTS = 2000;

export interface LmsThreadPage {
  items: LmsContributionView[];
  next_cursor: { after_created_at: string; after_id: string } | null;
}

/**
 * Thread read (FR-002, FR-010, SC-004): the direct API applies the
 * authoritative moderation state, so a contribution the server withholds is
 * never served, whatever the browser does. The reader must hold the read
 * capability and be in the current audience; a draft topic is not found.
 * Safeguarding evidence is never joined here. Keyset-paged, at most 100 rows.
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
      const org = topic.organizationId;
      const pub = await this.engine.latest(
        tx,
        actor.tenantId,
        org,
        'topic',
        topic.id,
        ['draft', 'publish'],
      );
      if (pub?.operation === 'draft') lmsNotFound();
      const rows = await this.port.listThread(
        tx,
        actor.tenantId,
        org,
        topic.id,
        after,
        limit,
      );
      const ids = rows.map((r) => r.id);
      const facts = await tx.lms_discussion_transitions.findMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: org,
          object_kind: 'contribution',
          object_id: { in: ids },
          operation: { in: FACT_OPERATIONS },
        },
        select: {
          object_id: true,
          operation: true,
          actor_id: true,
          result_version: true,
          created_at: true,
        },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        take: MAX_FACTS,
      });
      const corrections = await tx.lms_discussion_corrections.findMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: org,
          contribution_id: { in: ids },
        },
        select: { contribution_id: true, version: true, body: true },
        orderBy: { version: 'desc' },
        take: MAX_FACTS,
      });
      const latestCorrection = new Map<
        string,
        { version: number; body: string }
      >();
      for (const c of corrections) {
        if (!latestCorrection.has(c.contribution_id)) {
          latestCorrection.set(c.contribution_id, {
            version: c.version,
            body: c.body,
          });
        }
      }
      const withheld = await this.withheldDescendants(
        actor.tenantId,
        org,
        topic.id,
        tx,
      );
      const endorsers = new Set<string>();
      for (const f of facts) {
        if (f.operation !== 'endorse' || endorsers.has(f.actor_id)) continue;
        const holds = await this.capability.has(
          actor.tenantId,
          org,
          f.actor_id,
          LMS_DISCUSSION_CAPABILITY.ENDORSE,
        );
        if (holds) endorsers.add(f.actor_id);
      }
      const items = projectLmsThread({
        rows,
        facts,
        corrections: latestCorrection,
        withheldDescendants: withheld,
        currentEndorsers: endorsers,
      });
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
    tx: LmsTx,
  ): Promise<Set<string>> {
    const policy = await currentLmsDiscussionPolicy(tx, tenantId, org);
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
      take: MAX_FACTS,
    });
    const roots = quarantined.map((q) => q.object_id);
    return new Set(await this.port.descendantsOf(tx, tenantId, org, roots));
  }
}
