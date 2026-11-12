import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsUnlockingStateQueryDto } from './dto/lms-discussion-unlocking.dto';
import {
  LMS_UNLOCKING_VIEWER_CAPABILITY_IDS,
  type LmsUnlockingOverrideHistoryQueryDto,
  type LmsUnlockingOverrideHistoryResponseDto,
  type LmsUnlockingPrerequisitesQueryDto,
  type LmsUnlockingPrerequisitesResponseDto,
  type LmsUnlockingStateResponseDto,
  type LmsUnlockingViewerCapabilityId,
} from './dto/lms-unlocking-read.dto';
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import {
  type LmsDiscussionActor,
  assertLmsSchoolInScope,
  lmsPageSize,
} from './lms-discussion-unlocking.helper';
import {
  type LmsPrerequisiteEdge,
  normalizeLmsEdges,
} from './lms-prerequisite-graph.helper';
import { LmsUnlockingStateService } from './lms-unlocking-state.service';

/**
 * Reads of sequential unlocking (FR-014, US-67.6; OQ-67-PU-1..3). The routes
 * stay behind the enablement guard and the capability guard; this service
 * additionally scopes every query by tenant, the one leaf school the caller
 * names (which must be a school where the route capability is held) and the
 * course. Nothing here grants authority: `viewer_capabilities` only reports
 * what the capability source says the caller holds, and today that source
 * grants nothing (OWNER-GRANT-001 open), so it is empty by default.
 */
@Injectable()
export class LmsUnlockingReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly states: LmsUnlockingStateService,
    private readonly capability: LmsDiscussionCapabilityService,
  ) {}

  /** The computed unlock state plus the caller's exact unlocking ids. */
  async unlockState(
    actor: LmsDiscussionActor,
    courseId: string,
    query: LmsUnlockingStateQueryDto,
  ): Promise<LmsUnlockingStateResponseDto> {
    const view = await this.states.state(actor, courseId, query);
    const org = assertLmsSchoolInScope(actor, query.organization_id);
    return {
      ...view,
      viewer_capabilities: await this.viewerCapabilities(actor, org),
    };
  }

  /**
   * Each closed unlocking id the caller currently holds in this school, asked
   * of the capability source one id at a time. A source failure or anything
   * but an explicit `true` withholds the id (deny by default).
   */
  async viewerCapabilities(
    actor: LmsDiscussionActor,
    organizationId: string,
  ): Promise<LmsUnlockingViewerCapabilityId[]> {
    const held: LmsUnlockingViewerCapabilityId[] = [];
    for (const id of LMS_UNLOCKING_VIEWER_CAPABILITY_IDS) {
      const granted = await this.capability
        .has(actor.tenantId, organizationId, actor.actorId, id)
        .catch(() => false);
      if (granted === true) held.push(id);
    }
    return held;
  }

  /**
   * The current prerequisite graph version and its edges, so the editor saves
   * against the real `base_version`. Version 0 with no edges when none exists.
   */
  async prerequisites(
    actor: LmsDiscussionActor,
    courseId: string,
    query: LmsUnlockingPrerequisitesQueryDto,
  ): Promise<LmsUnlockingPrerequisitesResponseDto> {
    const org = assertLmsSchoolInScope(actor, query.organization_id);
    const current = await this.prisma.lms_prerequisite_graph_versions.findFirst(
      {
        where: {
          tenant_id: actor.tenantId,
          organization_id: org,
          course_id: courseId,
        },
        orderBy: { version: 'desc' },
        select: {
          version: true,
          edges: true,
          created_by: true,
          created_at: true,
        },
      },
    );
    const stored = Array.isArray(current?.edges)
      ? (current.edges as unknown as LmsPrerequisiteEdge[])
      : [];
    return {
      course_id: courseId,
      organization_id: org,
      graph_version: current?.version ?? 0,
      edges: normalizeLmsEdges(stored),
      saved_by: current?.created_by ?? null,
      saved_at: current ? current.created_at.toISOString() : null,
    };
  }

  /**
   * Retained override history, newest first, keyset-paginated on
   * (created_at, id): default 25, never more than 100 per page. History is
   * append-only, so a superseded record still appears.
   */
  async overrideHistory(
    actor: LmsDiscussionActor,
    courseId: string,
    query: LmsUnlockingOverrideHistoryQueryDto,
  ): Promise<LmsUnlockingOverrideHistoryResponseDto> {
    const org = assertLmsSchoolInScope(actor, query.organization_id);
    const limit = lmsPageSize(query.limit);
    const after = overrideCursor(query);
    const rows = await this.prisma.lms_unlock_overrides.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: org,
        course_id: courseId,
        ...(query.module_id ? { module_id: query.module_id } : {}),
        ...(after
          ? {
              OR: [
                { created_at: { lt: after.createdAt } },
                { created_at: after.createdAt, id: { lt: after.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        kind: true,
        module_id: true,
        learner_id: true,
        corrected_version: true,
        reason: true,
        actor_id: true,
        supersedes_id: true,
        created_at: true,
      },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return {
      items: page.map((r) => ({
        id: r.id,
        kind: r.kind === 'prerequisite' ? 'prerequisite' : 'completion',
        module_id: r.module_id,
        learner_id: r.learner_id ?? null,
        corrected_version: r.corrected_version,
        reason: r.reason,
        actor_id: r.actor_id,
        supersedes_id: r.supersedes_id ?? null,
        created_at: r.created_at.toISOString(),
      })),
      next_cursor:
        rows.length > limit && last
          ? {
              after_created_at: last.created_at.toISOString(),
              after_id: last.id,
            }
          : null,
    };
  }
}

/** Both halves of the keyset cursor, or neither. */
function overrideCursor(
  query: LmsUnlockingOverrideHistoryQueryDto,
): { createdAt: Date; id: string } | null {
  const hasAt = query.after_created_at !== undefined;
  const hasId = query.after_id !== undefined;
  if (!hasAt && !hasId) return null;
  if (hasAt !== hasId) {
    throw new BadRequestException(
      'after_created_at and after_id must be supplied together.',
    );
  }
  return {
    createdAt: new Date(query.after_created_at as string),
    id: query.after_id as string,
  };
}
