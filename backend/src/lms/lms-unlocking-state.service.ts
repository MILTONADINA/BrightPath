import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsUnlockingStateQueryDto } from './dto/lms-discussion-unlocking.dto';
import {
  type LmsDiscussionActor,
  assertLmsSchoolInScope,
} from './lms-discussion-unlocking.helper';
import {
  type LmsModuleUnlock,
  type LmsPrerequisiteEdge,
  computeLmsUnlockState,
} from './lms-prerequisite-graph.helper';

const MAX_MODULES = 500;
const MAX_FACTS = 5000;

/**
 * The completion version each override selects. A correction recorded before a
 * revocation was known does not survive it; one recorded afterwards is the
 * authorized correction path (FR-014).
 */
function acceptedCompletions(
  overrides: readonly {
    kind: string;
    module_id: string;
    corrected_version: number;
    created_at: Date;
  }[],
  evidence: readonly {
    module_id: string;
    evidence_version: number;
    revoked_at: Date | null;
    created_at: Date;
  }[],
): Map<string, number> {
  const accepted = new Map<string, number>();
  for (const o of overrides) {
    if (o.kind !== 'completion') continue;
    const outlived = evidence.some(
      (e) =>
        e.module_id === o.module_id &&
        e.evidence_version > o.corrected_version &&
        e.revoked_at !== null &&
        Math.max(+e.revoked_at, +(e.created_at ?? e.revoked_at)) >=
          +o.created_at,
    );
    if (!outlived) accepted.set(o.module_id, o.corrected_version);
    else accepted.delete(o.module_id);
  }
  return accepted;
}

export interface LmsUnlockStateView {
  course_id: string;
  graph_version: number;
  modules: LmsModuleUnlock[];
}

/**
 * Computed unlock state for the calling learner (FR-014, US-67.6). Derived on
 * every request from the current graph version, any prerequisite override
 * naming an earlier version for a module, the learner's authoritative
 * completion evidence and completion overrides. Display order is not read;
 * no client-held completion proof is accepted. With no saved graph every
 * module is unlocked (sequential unlocking is not configured for the course).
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
      select: { version: true, edges: true },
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
        created_at: true,
      },
      take: MAX_FACTS,
    });
    const graphFor = new Map<string, number>();
    for (const o of overrides) {
      if (o.kind === 'prerequisite')
        graphFor.set(o.module_id, o.corrected_version);
    }
    const edgesOf = (version: number | undefined): LmsPrerequisiteEdge[] =>
      (graphs.find((g) => g.version === version)
        ?.edges as unknown as LmsPrerequisiteEdge[]) ?? [];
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
    if (evidence.length === MAX_FACTS) {
      new Logger('LmsUnlockingState').warn(
        'completion_read_refused reason=incomplete',
      );
      throw new ConflictException({ code: 'LMS_COMPLETION_READ_INCOMPLETE' });
    }
    const accepted = acceptedCompletions(overrides, evidence);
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
