import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertFilePurposesEnabled,
  type LmsAssignmentFileProfile,
} from './lms-assignment-file-profile';
import {
  LMS_FILE_CATEGORIES,
  LMS_FILE_POLICY_MAX_BYTES,
  LMS_FILE_POLICY_MAX_FILES,
  type LmsFilePolicyInput,
} from './lms-assignment-policy.helper';
import {
  declaredFileCategory,
  isExecutableSignature,
  LMS_FILE_FAMILY_OF,
  sniffFileFamily,
  type LmsFileCategory,
} from './lms-file-signature.helper';

/**
 * FR-003 / US-65.3 (BP-BLUEPRINT-0636-AC-001): reservation-time enforcement of the bound,
 * immutable file policy. Dormant behind the file profile (OWNER-FILE-001): with the shipped
 * profile every call is the registered disabled-operation denial before any check.
 * The uploader role or title, and the declared filename, never override a limit.
 */

/** The only approved transfer mode; any other mode is refused. */
export const LMS_RESERVED_UPLOAD_MODE = 'reserved_upload';

/** The unactivated D3-FILE ceilings as a policy; never wider than the dormant constants. */
export const LMS_DORMANT_FILE_POLICY: Readonly<LmsFilePolicyInput> = {
  allowed_categories: [...LMS_FILE_CATEGORIES],
  max_files: LMS_FILE_POLICY_MAX_FILES,
  max_bytes: LMS_FILE_POLICY_MAX_BYTES,
  accessibility_text_required: false,
  transfer_mode: LMS_RESERVED_UPLOAD_MODE,
};

export interface LmsFileReservationRequest {
  declared_name: string;
  declared_mime: string;
  byte_size: number;
  leading_bytes: Uint8Array;
  /** Files already accepted for this attempt (or assignment). */
  accepted_count: number;
  accessibility_text?: string | null;
  transfer_mode: string;
  /** Carried for audit only. Never consulted: no role or title grants an exception. */
  uploader?: { role?: string; title?: string };
}

function refuse(code: ErrorCode, message: string, reason: string): never {
  throw new DomainException(code, message, { reason });
}

const refuseType = (reason: string): never =>
  refuse(
    ErrorCode.FILE_TYPE_NOT_ALLOWED,
    'This file type is not allowed for this assignment.',
    reason,
  );

function checkSignature(
  policy: LmsFilePolicyInput,
  request: LmsFileReservationRequest,
): LmsFileCategory {
  if (isExecutableSignature(request.leading_bytes))
    return refuseType('executable_signature');
  const family = sniffFileFamily(request.leading_bytes);
  if (!family) return refuseType('unknown_signature');
  const declared = declaredFileCategory(
    request.declared_name,
    request.declared_mime,
  );
  if (!declared) return refuseType('declared_type_mismatch');
  if (LMS_FILE_FAMILY_OF[declared] !== family)
    return refuseType('signature_mismatch');
  if (!(policy.allowed_categories ?? []).includes(declared))
    return refuseType('category_not_allowed');
  return declared;
}

/**
 * Checks in order: (a) the profile, (b) byte size, (c) magic-byte signature and category,
 * (d) count, (e) accessibility text, (f) transfer mode. Missing policy limits refuse.
 */
export function assertLmsFileReservation(
  profile: LmsAssignmentFileProfile | undefined,
  policy: LmsFilePolicyInput | null,
  request: LmsFileReservationRequest,
): { category: LmsFileCategory } {
  assertFilePurposesEnabled(profile);
  if (!policy) return refuseType('no_file_policy');
  const maxBytes = Math.min(policy.max_bytes ?? 0, LMS_FILE_POLICY_MAX_BYTES);
  if (
    !Number.isInteger(request.byte_size) ||
    request.byte_size < 1 ||
    request.byte_size > maxBytes
  ) {
    refuse(
      ErrorCode.FILE_SIZE_EXCEEDED,
      'This file is larger than this assignment allows.',
      'byte_limit',
    );
  }
  const category = checkSignature(policy, request);
  const maxFiles = Math.min(policy.max_files ?? 0, LMS_FILE_POLICY_MAX_FILES);
  if (request.accepted_count >= maxFiles) {
    refuse(
      ErrorCode.FILE_COUNT_EXCEEDED,
      'This attempt already holds the most files this assignment allows.',
      'count_limit',
    );
  }
  if (
    policy.accessibility_text_required !== false &&
    !request.accessibility_text?.trim()
  ) {
    refuse(
      ErrorCode.FILE_ACCESSIBILITY_TEXT_REQUIRED,
      'Add a text description of this file before uploading it.',
      'accessibility_text_missing',
    );
  }
  if (
    !policy.transfer_mode ||
    request.transfer_mode !== policy.transfer_mode ||
    policy.transfer_mode !== LMS_RESERVED_UPLOAD_MODE
  ) {
    refuse(
      ErrorCode.FILE_TRANSFER_MODE_NOT_ALLOWED,
      'This upload method is not allowed for this assignment.',
      'transfer_mode',
    );
  }
  return { category };
}

/** The separate acceptance step: reserved -> transferred -> scanned -> accepted. */
export type LmsFileObjectState =
  'reserved' | 'transferred' | 'scanned' | 'accepted' | 'scan_failed';
export type LmsFileObjectEvent =
  'transfer_complete' | 'scan_clean' | 'scan_failed' | 'accept';

const TRANSITIONS: Partial<
  Record<
    LmsFileObjectState,
    Partial<Record<LmsFileObjectEvent, LmsFileObjectState>>
  >
> = {
  reserved: { transfer_complete: 'transferred' },
  transferred: { scan_clean: 'scanned', scan_failed: 'scan_failed' },
  scanned: { accept: 'accepted' },
};

/** A scan failure and an accepted object are terminal; every other move is refused. */
export function nextLmsFileObjectState(
  state: LmsFileObjectState,
  event: LmsFileObjectEvent,
): LmsFileObjectState {
  const next = TRANSITIONS[state]?.[event];
  if (!next) {
    refuse(
      ErrorCode.FILE_STATE_TRANSITION_INVALID,
      'This file cannot move to that state.',
      `${state}:${event}`,
    );
  }
  return next;
}

/**
 * Only an accepted object may be attached to an attempt. Attaching a non-USABLE object is
 * feature 64 FR-005's FILE_NOT_USABLE (BLUEPRINT L526), whatever the scan state.
 */
export function assertLmsFileAttachable(state: LmsFileObjectState): void {
  if (state !== 'accepted') {
    refuse(
      ErrorCode.LMS_ASSIGNMENT_FILE_NOT_USABLE,
      'This file has not passed checks yet and cannot be attached.',
      state,
    );
  }
}

/**
 * Submit/draft attach boundary. No accepted-object registry exists while files are dormant
 * (OWNER-FILE-001), so no file id can be shown to be USABLE and a file payload is refused
 * with feature 64's 422 LMS.ASSIGNMENT.FILE_NOT_USABLE naming the state (feature-64 FR-005
 * L67, API table L167; BLUEPRINT L526). FILE.NOT_ACCEPTED stays on the upload-object
 * lifecycle (assertLmsFileAttachable).
 */
export function assertLmsFilePayloadAttachable(
  payload: { payload_type: string; file_id?: string } | null,
): void {
  if (payload?.payload_type !== 'file') return;
  throw new DomainException(
    ErrorCode.LMS_ASSIGNMENT_FILE_NOT_USABLE,
    'Only files that finished scanning can be attached.',
    {
      reason: 'UNKNOWN',
      files: [{ fileId: payload.file_id ?? null, state: 'UNKNOWN' }],
    },
  );
}
