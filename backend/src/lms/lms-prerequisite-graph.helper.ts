/**
 * Pure prerequisite-graph logic for sequential unlocking (FR-014, US-67.6).
 * Access is decided only from the versioned edge set and authoritative
 * completion evidence; display order is never an input.
 */

export interface LmsPrerequisiteEdge {
  module_id: string;
  requires_module_id: string;
}

/** Deduplicate edges and sort them so equal graphs store identically. */
export function normalizeLmsEdges(
  edges: readonly LmsPrerequisiteEdge[],
): LmsPrerequisiteEdge[] {
  const seen = new Map<string, LmsPrerequisiteEdge>();
  for (const e of edges) {
    seen.set(`${e.module_id}>${e.requires_module_id}`, {
      module_id: e.module_id,
      requires_module_id: e.requires_module_id,
    });
  }
  return [...seen.values()].sort((a, b) =>
    a.module_id === b.module_id
      ? a.requires_module_id.localeCompare(b.requires_module_id)
      : a.module_id.localeCompare(b.module_id),
  );
}

/**
 * The first edge that closes a cycle (a self-requirement included), or null
 * when the graph is acyclic. Iterative DFS, so a deep chain cannot overflow.
 */
export function findLmsPrerequisiteCycle(
  edges: readonly LmsPrerequisiteEdge[],
): LmsPrerequisiteEdge | null {
  const out = new Map<string, LmsPrerequisiteEdge[]>();
  for (const e of normalizeLmsEdges(edges)) {
    if (e.module_id === e.requires_module_id) return e;
    const list = out.get(e.module_id) ?? [];
    list.push(e);
    out.set(e.module_id, list);
  }
  const state = new Map<string, 1 | 2>();
  for (const start of [...out.keys()].sort()) {
    if (state.has(start)) continue;
    const stack: Array<{ node: string; next: number }> = [
      { node: start, next: 0 },
    ];
    state.set(start, 1);
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const list = out.get(top.node) ?? [];
      if (top.next >= list.length) {
        state.set(top.node, 2);
        stack.pop();
        continue;
      }
      const edge = list[top.next++];
      const s = state.get(edge.requires_module_id);
      if (s === 1) return edge;
      if (s === undefined) {
        state.set(edge.requires_module_id, 1);
        stack.push({ node: edge.requires_module_id, next: 0 });
      }
    }
  }
  return null;
}

export interface LmsCompletionFact {
  module_id: string;
  evidence_version: number;
  revoked: boolean;
}

export interface LmsModuleUnlock {
  module_id: string;
  unlocked: boolean;
  blocked_by: string[];
}

/**
 * Unlock state of each module for one learner. A prerequisite counts as
 * complete only when the authoritative evidence at the accepted version is
 * present and not revoked: the accepted version is the override's corrected
 * version when one exists, otherwise the latest evidence version. A revoked
 * latest version therefore never unlocks, and no client-held proof is read.
 */
export function computeLmsUnlockState(
  moduleIds: readonly string[],
  edges: readonly LmsPrerequisiteEdge[],
  evidence: readonly LmsCompletionFact[],
  acceptedVersion: ReadonlyMap<string, number>,
): LmsModuleUnlock[] {
  const latest = new Map<string, number>();
  for (const f of evidence) {
    latest.set(
      f.module_id,
      Math.max(latest.get(f.module_id) ?? 0, f.evidence_version),
    );
  }
  const complete = (moduleId: string): boolean => {
    // A retained correction cannot resurrect evidence after an authoritative
    // revocation. A later affirmative source version is required to clear it.
    if (
      evidence.some(
        (f) =>
          f.module_id === moduleId &&
          f.evidence_version === latest.get(moduleId) &&
          f.revoked,
      )
    )
      return false;
    const version = acceptedVersion.get(moduleId) ?? latest.get(moduleId);
    if (version === undefined) return false;
    return evidence.some(
      (f) =>
        f.module_id === moduleId &&
        f.evidence_version === version &&
        !f.revoked,
    );
  };
  return [...moduleIds].sort().map((moduleId) => {
    const blockedBy = edges
      .filter(
        (e) => e.module_id === moduleId && !complete(e.requires_module_id),
      )
      .map((e) => e.requires_module_id)
      .sort();
    return {
      module_id: moduleId,
      unlocked: blockedBy.length === 0,
      blocked_by: blockedBy,
    };
  });
}
