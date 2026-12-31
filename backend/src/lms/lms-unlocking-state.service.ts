import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsUnlockingStateQueryDto } from './dto/lms-discussion-unlocking.dto';
import { acceptedLmsCompletions } from './lms-completion-override.helper';
import {
  type LmsDiscussionActor,
  assertLmsSchoolInScope,
} from './lms-discussion-unlocking.helper';
import {
  type LmsModuleUnlock,
  type LmsPrerequisiteEdge,
  computeLmsUnlockState,
} from './lms-prerequisite-graph.helper';
import { lmsPrerequisitePins } from './lms-prerequisite-pin.helper';

function isEdge(value: unknown): value is LmsPrerequisiteEdge {
  return (
    typeof value === 'object' &&
    value !== null &&
    'module_id' in value &&
    typeof value.module_id === 'string' &&
    'requires_module_id' in value &&
    typeof value.requires_module_id === 'string'
  );
}

const MAX_MODULES = 500;
const MAX_FACTS = 5000;

/** A capped read could omit a newer override or revocation: refuse it. */
function assertComplete(rows: readonly unknown[]): void {
  if (rows.length < MAX_FACTS) return;
  new Logger('LmsUnlockingState').warn(
    'completion_read_refused reason=incomplete',
  );
  throw new ConflictException({ code: 'LMS_COMPLETION_READ_INCOMPLETE' });
}

export interface LmsUnlockStateView {
  course_id: string;
  graph_version: number;
  modules: LmsModuleUnlock[];
}

/**
 * Computed unlock state for the calling learner (FR-014, US-67.6). Derived on
 * every request from the current graph version, any prerequisite override
 * still in force for this learner (lmsPrerequisitePins), the learner's
 * authoritative completion evidence and completion overrides. Display order
 * is not read; no client-held completion proof is accepted. With no saved
 * graph every module is unlocked (sequential unlocking is not configured for
 * the course).
 */
@Injectable()
export class LmsUnlockingStateService {
  constructor(private readonly prisma: PrismaService) {}

  async state(
    actor: LmsDiscussionActor,
    courseId: string,
    query: LmsUnlockingStateQueryDto,
  ): Promise<LmsUnlockStateView> {
    const org = assertLmsSchoolInScope(actor, query.organization_id);
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: org,
      course_id: courseId,
    };
    const units = await this.prisma.course_units.findMany({
      where: {
        tenant_id: actor.tenantId,
        course_id: courseId,
        deleted_at: null,
      },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: MAX_MODULES,
    });
    const graphs = await this.prisma.lms_prerequisite_graph_versions.findMany({
      where: scope,
      orderBy: { version: 'desc' },
      select: { version: true, edges: true, created_at: true },
      take: MAX_MODULES,
    });
    const current = graphs[0];
    const overrides = await this.prisma.lms_unlock_overrides.findMany({
      where: {
        ...scope,
        OR: [
          { kind: 'prerequisite' },
          { kind: 'completion', learner_id: actor.actorId },
        ],
      },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      select: {
        kind: true,
        module_id: true,
        corrected_version: true,
        actor_id: true,
        created_at: true,
      },
      take: MAX_FACTS,
    });
    assertComplete(overrides);
    const graphFor = lmsPrerequisitePins(overrides, current, actor.actorId);
    // A pinned version may be older than the newest graphs read above.
    const unread = units.flatMap((u) => {
      const pinned = graphFor.get(u.id);
      return pinned === undefined || graphs.some((g) => g.version === pinned)
        ? []
        : [pinned];
    });
    const older = unread.length
      ? await this.prisma.lms_prerequisite_graph_versions.findMany({
          where: { ...scope, version: { in: [...new Set(unread)] } },
          select: { version: true, edges: true },
          take: MAX_MODULES,
        })
      : [];
    const known = [...graphs, ...older];
    // A version that is not on file, or a stored edge set that is not a list of
    // edges, refuses: it never unlocks.
    const edgesOf = (version: number | undefined): LmsPrerequisiteEdge[] => {
      const graph = known.find((g) => g.version === version);
      if (version !== undefined && !graph)
        throw new ConflictException({ code: 'LMS_PREREQUISITE_GRAPH_INVALID' });
      const stored = graph?.edges ?? [];
      const list: unknown[] = Array.isArray(stored) ? stored : [];
      const read = list.filter(isEdge);
      if (!Array.isArray(stored) || read.length !== list.length)
        throw new ConflictException({ code: 'LMS_PREREQUISITE_GRAPH_INVALID' });
      return read;
    };
    const edges = units.flatMap((u) =>
      edgesOf(graphFor.get(u.id) ?? current?.version).filter(
        (e) => e.module_id === u.id,
      ),
    );
    const evidence = await this.prisma.lms_completion_evidence.findMany({
      where: { ...scope, learner_id: actor.actorId },
      select: {
        module_id: true,
        evidence_version: true,
        revoked_at: true,
        created_at: true,
      },
      orderBy: [{ evidence_version: 'desc' }, { id: 'asc' }],
      take: MAX_FACTS,
    });
    assertComplete(evidence);
    const accepted = acceptedLmsCompletions(overrides, evidence);
    const modules = computeLmsUnlockState(
      units.map((u) => u.id),
      edges,
      evidence.map((e) => ({
        module_id: e.module_id,
        evidence_version: e.evidence_version,
        revoked: e.revoked_at !== null,
      })),
      accepted,
    );
    return {
      course_id: courseId,
      graph_version: current?.version ?? 0,
      modules,
    };
  }
}
