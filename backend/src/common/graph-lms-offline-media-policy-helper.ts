/**
 * BPB-LMS-OFFLINE-EXPERIENCE D2 - media, transfer and print verdicts
 * (FR-004, FR-005, FR-008). Pure: no I/O, no clock (callers pass `now`).
 *
 * Nothing here assumes a codec, a byte limit or a print policy: every value
 * comes from a measured representation row, a transfer-limit row projected
 * from the signed profile, or the profile itself.
 */

// ---------------------------------------------------------------- FR-004

export interface MediaRepresentationFacts {
  readonly id: string;
  readonly codec: string;
  readonly container: string;
  readonly measuredCompatible: boolean;
  readonly decodeCostOk: boolean;
  readonly byteSize: number;
  readonly licenceDownloadAllowed: boolean;
  readonly privacyDownloadAllowed: boolean;
  readonly downloadExpiresAt: Date | null;
  readonly storageAuthorityRef: string | null;
}

export interface DeviceProbe {
  /** Decoders the device reported, lower-case (for example `h264`). */
  readonly decoders: readonly string[];
}

export interface MediaSelection {
  /** The chosen representation id, or null when only the text alternative fits. */
  readonly chosenId: string | null;
  /** Download is offered only with licensing, privacy, expiry and storage authority. */
  readonly downloadOffered: boolean;
  /** Always returned: streaming is never mandatory. */
  readonly textAlternativeRef: string | null;
}

/**
 * Picks the smallest representation that is measured compatible for the
 * profile, has an acceptable decode cost and whose codec the device probe
 * reports. HEVC (or any codec) is never assumed: an unreported codec is
 * skipped. With no fit, the approved text or transcript alternative remains.
 */
export function selectMediaRepresentation(
  reps: readonly MediaRepresentationFacts[],
  probe: DeviceProbe,
  textAlternativeRef: string | null,
  now: Date,
): MediaSelection {
  const decoders = new Set(probe.decoders.map((d) => d.toLowerCase()));
  const fit = reps
    .filter(
      (r) =>
        r.measuredCompatible &&
        r.decodeCostOk &&
        decoders.has(r.codec.toLowerCase()),
    )
    .sort((a, b) => a.byteSize - b.byteSize)[0];
  return {
    chosenId: fit ? fit.id : null,
    downloadOffered: fit ? downloadAuthorized(fit, now) : false,
    textAlternativeRef,
  };
}

export function downloadAuthorized(
  rep: MediaRepresentationFacts,
  now: Date,
): boolean {
  return (
    rep.licenceDownloadAllowed &&
    rep.privacyDownloadAllowed &&
    rep.downloadExpiresAt !== null &&
    rep.downloadExpiresAt.getTime() > now.getTime() &&
    typeof rep.storageAuthorityRef === 'string' &&
    rep.storageAuthorityRef.trim() !== ''
  );
}

// ---------------------------------------------------------------- FR-005

export interface TransferLimitFacts {
  readonly limitBytes: number;
  readonly resumableApproved: boolean;
}

export type TransferVerdict =
  | { readonly status: 'refused'; readonly reason: TransferRefusal }
  | {
      readonly status: 'warning_required';
      readonly warningKey: string;
      readonly sizeBytes: number;
    }
  | {
      readonly status: 'reservable';
      readonly resumable: boolean;
      readonly warningKey: string;
    };

export type TransferRefusal =
  | 'category_undeclared'
  | 'limit_exceeded'
  | 'beyond_single_request_envelope'
  | 'storage_policy_mismatch';

export const LMS_TRANSFER_DATA_COST_WARNING_KEY =
  'lms.offline.transfer.data_cost_warning';

/**
 * Refuses before any costly transfer: an undeclared category, a size over the
 * category limit, a mismatch with the object-storage policy, or a size over
 * the proved single-request envelope while resumability is unapproved. A
 * permitted transfer needs the data-cost warning acknowledged first, and
 * resumability is reported only when the exact contract is approved.
 */
export function transferVerdict(input: {
  readonly sizeBytes: number;
  readonly limit: TransferLimitFacts | null;
  readonly storagePolicyBytes: number | null;
  readonly singleRequestEnvelopeBytes: number | null;
  readonly warningAcknowledged: boolean;
}): TransferVerdict {
  const { limit } = input;
  if (!limit) return { status: 'refused', reason: 'category_undeclared' };
  if (input.storagePolicyBytes !== limit.limitBytes)
    return { status: 'refused', reason: 'storage_policy_mismatch' };
  if (input.sizeBytes > limit.limitBytes)
    return { status: 'refused', reason: 'limit_exceeded' };
  const envelope = input.singleRequestEnvelopeBytes;
  if (
    !limit.resumableApproved &&
    (envelope === null || input.sizeBytes > envelope)
  )
    return { status: 'refused', reason: 'beyond_single_request_envelope' };
  if (!input.warningAcknowledged)
    return {
      status: 'warning_required',
      warningKey: LMS_TRANSFER_DATA_COST_WARNING_KEY,
      sizeBytes: input.sizeBytes,
    };
  return {
    status: 'reservable',
    resumable: limit.resumableApproved,
    warningKey: LMS_TRANSFER_DATA_COST_WARNING_KEY,
  };
}

// ---------------------------------------------------------------- FR-008

export type PrintRefusal =
  | 'print_policy_missing'
  | 'print_not_authorized'
  | 'private_data_not_covered'
  | 'accessible_output_unavailable';

/**
 * Printing is separately authorized and needs an approved policy; private
 * data is printed only when that policy covers it, and the output must be
 * available in an accessible form.
 */
export function printRefusal(input: {
  readonly printPolicyRef: string | null;
  readonly printAuthorized: boolean;
  readonly includesPrivateData: boolean;
  readonly policyCoversPrivateData: boolean;
  readonly accessibleOutputAvailable: boolean;
}): PrintRefusal | null {
  if (!input.printPolicyRef || input.printPolicyRef.trim() === '')
    return 'print_policy_missing';
  if (!input.printAuthorized) return 'print_not_authorized';
  if (input.includesPrivateData && !input.policyCoversPrivateData)
    return 'private_data_not_covered';
  if (!input.accessibleOutputAvailable) return 'accessible_output_unavailable';
  return null;
}

/**
 * Essential learning content never requires watching video: a material whose
 * essential content is a video must carry an approved text alternative.
 */
export function essentialContentReachable(input: {
  readonly isVideo: boolean;
  readonly textAlternativeRef: string | null;
}): boolean {
  if (!input.isVideo) return true;
  return (
    typeof input.textAlternativeRef === 'string' &&
    input.textAlternativeRef.trim() !== ''
  );
}
