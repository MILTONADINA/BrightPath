import { FileObjectStates } from '../lifecycle/file-object-state';

/**
 * The single adapter point between the files-use code and the file object
 * lifecycle owned by group g3-files-intake (`file-object-state.ts` export `FileObjectStates`, states
 * RESERVED, QUARANTINED, USABLE, REJECTED, EXPIRED, PURGED). Everything in
 * `usage/` reads the state names from here, so a rename on the lifecycle side
 * changes exactly one import.
 */
export const FILE_STATE = {
  RESERVED: FileObjectStates.RESERVED,
  QUARANTINED: FileObjectStates.QUARANTINED,
  USABLE: FileObjectStates.USABLE,
  REJECTED: FileObjectStates.REJECTED,
  EXPIRED: FileObjectStates.EXPIRED,
  PURGED: FileObjectStates.PURGED,
} as const;

/** Only a conclusively scanned object may be attached or read (FR-006, FR-010). */
export const ATTACHABLE_STATE: string = FILE_STATE.USABLE;

/**
 * States cleanup may purge automatically (FR-008): rejected scans and expired
 * reservations/quarantines. USABLE -> PURGED is a lifecycle edge too, but no
 * retention or supersession rule for a usable object is specified yet, so
 * cleanup never selects a USABLE object (deny by default; open question).
 */
export const AUTO_PURGEABLE_STATES: readonly string[] = [
  FILE_STATE.REJECTED,
  FILE_STATE.EXPIRED,
];

/** `evidence_holds.target_type` value that names a file object. */
export const EVIDENCE_HOLD_TARGET_FILE_OBJECT = 'file_object';
