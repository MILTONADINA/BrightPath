/**
 * The completion version each learner override selects (FR-014, FR-014.a).
 * The latest override for a module decides. Two at the same instant have no
 * order, so when they name different versions neither is in force. An override
 * naming a revoked version is ignored. Otherwise it counts only while every
 * revocation of a later version was both recorded and in effect strictly before
 * it; a missing time fails that test.
 */
export function acceptedLmsCompletions(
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
  const latest = new Map<string, { at: number; versions: Set<number> }>();
  for (const o of overrides) {
    if (o.kind !== 'completion') continue;
    const at = Number(o.created_at);
    const held = latest.get(o.module_id);
    if (!held || at > held.at)
      latest.set(o.module_id, { at, versions: new Set() });
    else if (at < held.at) continue;
    latest.get(o.module_id)?.versions.add(o.corrected_version);
  }
  const accepted = new Map<string, number>();
  for (const [moduleId, { at, versions }] of latest) {
    const [version, ...others] = versions;
    if (others.length > 0) continue;
    const spent = evidence.some(
      (e) =>
        e.module_id === moduleId &&
        e.revoked_at !== null &&
        (e.evidence_version === version ||
          (e.evidence_version > version &&
            !(Number(e.created_at) < at && Number(e.revoked_at) < at))),
    );
    if (!spent) accepted.set(moduleId, version);
  }
  return accepted;
}
