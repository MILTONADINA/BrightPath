import { sameLmsId } from './lms-canonical-id';

/**
 * The graph version each module is pinned to for this caller by a prerequisite
 * override (FR-014). Rows come oldest first. A pin applies only while the
 * newest graph version was recorded strictly before it: a graph its author
 * never saw ends it, and a tie or a missing time ends it too. A caller's own
 * pin never applies to that caller, so nobody lifts their own gate.
 */
export function lmsPrerequisitePins(
  overrides: readonly {
    kind: string;
    module_id: string;
    corrected_version: number;
    actor_id: string;
    created_at: Date;
  }[],
  newest: { created_at: Date } | undefined,
  callerId: string,
): Map<string, number> {
  const savedAt = Number(newest?.created_at);
  const pins = new Map<string, number>();
  for (const o of overrides) {
    if (o.kind !== 'prerequisite' || sameLmsId(o.actor_id, callerId)) continue;
    if (savedAt < Number(o.created_at))
      pins.set(o.module_id, o.corrected_version);
  }
  return pins;
}
