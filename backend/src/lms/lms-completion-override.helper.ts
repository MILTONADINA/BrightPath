/**
 * The completion version each learner override selects (FR-014, FR-014.a).
 * `overrides` arrive oldest first, so the latest one for a module decides. An
 * override counts only while every revocation of a later version was both
 * recorded and in effect strictly before it; a missing time fails that test.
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
  const accepted = new Map<string, number>();
  for (const o of overrides) {
    if (o.kind !== 'completion') continue;
    const madeAt = Number(o.created_at);
    const outlived = evidence.some(
      (e) =>
        e.module_id === o.module_id &&
        e.evidence_version > o.corrected_version &&
        e.revoked_at !== null &&
        !(Number(e.created_at) < madeAt && Number(e.revoked_at) < madeAt),
    );
    if (outlived) accepted.delete(o.module_id);
    else accepted.set(o.module_id, o.corrected_version);
  }
  return accepted;
}
