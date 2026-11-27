import {
  DURABLE_PROCESS_COMMS_ADMITTED_OPERATIONS,
  DURABLE_PROCESS_RELEASE_COMMS_CAPABILITIES as COMMS,
  type DurableProcessReleaseCommsCapability,
} from '../capabilities/durable-process-release-comms.capabilities';
import {
  FILES_USE_PROFILE_OWNER_FILE_001,
  type FilesUseOperation,
  type FilesUseOperationProfile,
} from '../capabilities/durable-process-files-use.capabilities';
import {
  FILE_LIFECYCLE_OPERATIONS as FILE_OPS,
  FILE_OPERATIONS_ENABLED,
} from '../../files/lifecycle/file-lifecycle-policy';

/**
 * Feature 15 FR-018: the closed catalogue of profile-gated file, announcement
 * and message operations. Every route that serves one of them carries its
 * operation id (DurableProcessOperation / DurableMutation) and is denied by
 * DurableProcessAdmissionGuard BEFORE authentication look-ups, role reads,
 * idempotency reservations or any domain read while the active profile does
 * not admit it (OWNER-FILE-001, LB-07-COMMS).
 *
 * Release-activation operations are deliberately NOT listed: they are control
 * prerequisites gated by the release-authority capability and the signed
 * authority verifier (LB-10), not by the profile they activate.
 */
export type DurableProcessOperationGate =
  | { family: 'FILE_LIFECYCLE' }
  | { family: 'FILE_USE'; use: FilesUseOperation }
  | { family: 'COMMS'; capability: DurableProcessReleaseCommsCapability };

export const DURABLE_PROCESS_GATED_OPERATIONS = Object.freeze({
  [FILE_OPS.RESERVE]: { family: 'FILE_LIFECYCLE' },
  [FILE_OPS.REACQUIRE]: { family: 'FILE_LIFECYCLE' },
  [FILE_OPS.CONFIRM]: { family: 'FILE_LIFECYCLE' },
  [FILE_OPS.LEGACY_UPLOAD_URL]: { family: 'FILE_LIFECYCLE' },
  [FILE_OPS.LEGACY_CONFIRM]: { family: 'FILE_LIFECYCLE' },
  [FILE_OPS.LEGACY_DELETE]: { family: 'FILE_LIFECYCLE' },
  'file.attach': { family: 'FILE_USE', use: 'attach' },
  'file.read': { family: 'FILE_USE', use: 'read' },
  'file.cleanup': { family: 'FILE_USE', use: 'cleanup' },
  'announcement.publish': {
    family: 'COMMS',
    capability: COMMS.ANNOUNCEMENT_PUBLISH,
  },
  'announcement.correct': {
    family: 'COMMS',
    capability: COMMS.ANNOUNCEMENT_CORRECT,
  },
  'announcement.withdraw': {
    family: 'COMMS',
    capability: COMMS.ANNOUNCEMENT_WITHDRAW,
  },
  // Republish is authorised by the publish capability (service contract).
  'announcement.republish': {
    family: 'COMMS',
    capability: COMMS.ANNOUNCEMENT_PUBLISH,
  },
  'announcement.history.read': {
    family: 'COMMS',
    capability: COMMS.ANNOUNCEMENT_HISTORY_READ,
  },
  'message.edit': { family: 'COMMS', capability: COMMS.MESSAGE_EDIT },
  'message.retract': { family: 'COMMS', capability: COMMS.MESSAGE_RETRACT },
  'message.history.read': {
    family: 'COMMS',
    capability: COMMS.MESSAGE_HISTORY_READ,
  },
} as const satisfies Record<string, DurableProcessOperationGate>);

export type DurableProcessGatedOperation =
  keyof typeof DURABLE_PROCESS_GATED_OPERATIONS;

export function isDurableProcessGatedOperation(
  op: string,
): op is DurableProcessGatedOperation {
  return Object.prototype.hasOwnProperty.call(
    DURABLE_PROCESS_GATED_OPERATIONS,
    op,
  );
}

/** What the active release profile admits for the gated families. */
export interface DurableProcessAdmissionProfile {
  fileLifecycle: boolean;
  filesUse: Readonly<FilesUseOperationProfile>;
  comms: ReadonlySet<DurableProcessReleaseCommsCapability>;
}

/** DI token; absent means the compiled first-school profile below. */
export const DURABLE_PROCESS_ADMISSION_PROFILE = Symbol(
  'DURABLE_PROCESS_ADMISSION_PROFILE',
);

/**
 * The only profile this build may ship with: nothing admitted. It is derived
 * from the existing compiled switches, so there is one source per family and
 * no environment override.
 */
export const DURABLE_PROCESS_COMPILED_PROFILE: DurableProcessAdmissionProfile =
  Object.freeze({
    fileLifecycle: FILE_OPERATIONS_ENABLED,
    filesUse: FILES_USE_PROFILE_OWNER_FILE_001,
    comms: DURABLE_PROCESS_COMMS_ADMITTED_OPERATIONS,
  });

/** Pure admission decision for one gated operation. Unknown ids are refused. */
export function isDurableProcessOperationAdmitted(
  op: string,
  profile: DurableProcessAdmissionProfile = DURABLE_PROCESS_COMPILED_PROFILE,
): boolean {
  if (!isDurableProcessGatedOperation(op)) return false;
  const gate: DurableProcessOperationGate =
    DURABLE_PROCESS_GATED_OPERATIONS[op];
  switch (gate.family) {
    case 'FILE_LIFECYCLE':
      return profile.fileLifecycle === true;
    case 'FILE_USE':
      return profile.filesUse[gate.use] === true;
    case 'COMMS':
      return profile.comms.has(gate.capability);
  }
}
