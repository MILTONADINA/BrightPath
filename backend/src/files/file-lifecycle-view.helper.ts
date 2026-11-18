import type { LifecycleFileRow } from './file-lifecycle-record.helper';

/** Metadata view: no storage path, URL, filename-derived key or digest. */
export interface FileLifecycleView {
  id: string;
  state: string;
  stateChangedAt: string;
  ageSeconds: number;
  conflictId: string | null;
  attached: boolean;
}

export function toFileLifecycleView(
  row: LifecycleFileRow,
  now: Date = new Date(),
): FileLifecycleView {
  return {
    id: row.id,
    state: row.lifecycle_state,
    stateChangedAt: row.state_changed_at.toISOString(),
    ageSeconds: Math.max(
      0,
      Math.floor((now.getTime() - row.state_changed_at.getTime()) / 1000),
    ),
    conflictId: row.conflict_id,
    attached: row.attached_entity_id !== null,
  };
}

/** True only for an object whose promoted bytes are bound to its verified digest. */
export function hasPromotedIntegrity(row: LifecycleFileRow): boolean {
  return (
    !!row.promoted_object_ref &&
    !!row.verified_digest &&
    row.promoted_digest === row.verified_digest
  );
}
