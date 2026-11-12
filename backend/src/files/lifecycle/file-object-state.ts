/**
 * Feature 15 (durable process) shared file-object state vocabulary.
 *
 * This is the ONE definition of the file lifecycle states and their allowed
 * edges. Intake (reserve/confirm/scan, group g3) and use (attach/read/cleanup,
 * group g4) both code against these exact strings; the migration's CHECK
 * constraint and transition trigger mirror the same table.
 *
 *   RESERVED    -> QUARANTINED | EXPIRED | REJECTED
 *   QUARANTINED -> USABLE | REJECTED | EXPIRED
 *   USABLE      -> PURGED
 *   REJECTED    -> PURGED
 *   EXPIRED     -> PURGED
 *   PURGED      -> (terminal)
 *
 * There is deliberately no RESERVED -> USABLE shortcut and no edge out of
 * USABLE other than PURGED (BP-BLUEPRINT-0480-R01/R03/R04-AC-001).
 */
export const FILE_OBJECT_STATES = [
  'RESERVED',
  'QUARANTINED',
  'USABLE',
  'REJECTED',
  'EXPIRED',
  'PURGED',
] as const;

export type FileObjectState = (typeof FILE_OBJECT_STATES)[number];

export const FileObjectStates: Readonly<{
  [K in FileObjectState]: K;
}> = Object.freeze({
  RESERVED: 'RESERVED',
  QUARANTINED: 'QUARANTINED',
  USABLE: 'USABLE',
  REJECTED: 'REJECTED',
  EXPIRED: 'EXPIRED',
  PURGED: 'PURGED',
});

export const FILE_OBJECT_STATE_EDGES: Readonly<
  Record<FileObjectState, readonly FileObjectState[]>
> = Object.freeze({
  RESERVED: Object.freeze(['QUARANTINED', 'EXPIRED', 'REJECTED'] as const),
  QUARANTINED: Object.freeze(['USABLE', 'REJECTED', 'EXPIRED'] as const),
  USABLE: Object.freeze(['PURGED'] as const),
  REJECTED: Object.freeze(['PURGED'] as const),
  EXPIRED: Object.freeze(['PURGED'] as const),
  PURGED: Object.freeze([] as const),
});

export function isFileObjectState(value: unknown): value is FileObjectState {
  return (
    typeof value === 'string' &&
    (FILE_OBJECT_STATES as readonly string[]).includes(value)
  );
}

/** True only for a declared edge; an unknown state never transitions. */
export function canTransitionFileObject(
  from: string,
  to: string,
): boolean {
  if (!isFileObjectState(from) || !isFileObjectState(to)) return false;
  return FILE_OBJECT_STATE_EDGES[from].includes(to);
}

/** States in which bytes may be attached or read by a business record. */
export const FILE_OBJECT_ATTACHABLE_STATES: readonly FileObjectState[] =
  Object.freeze(['USABLE'] as const);

/** States from which no further non-cleanup transition exists. */
export function isTerminalFileObjectState(state: FileObjectState): boolean {
  return FILE_OBJECT_STATE_EDGES[state].length === 0;
}
