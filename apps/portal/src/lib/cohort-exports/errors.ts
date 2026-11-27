/**
 * BPB-API-COHORT-EXPORT error classification. Clients discriminate by the canonical
 * envelope `code` ({ error: { code } }), never by HTTP status alone (features/README
 * convention 4). Every message is plain and never echoes a capability or identifier.
 */

export type CohortExportErrorKind =
  | 'expired'
  | 'revoked'
  | 'recipient_mismatch'
  | 'receipt_unavailable'
  | 'not_found'
  | 'state_conflict'
  | 'purpose_disabled'
  | 'denied'
  | 'disabled'
  | 'intent_reused'
  | 'offline'
  | 'incomplete_download'
  | 'unknown';

/** Raised by the download helper when the chunk stream cannot be trusted as whole. */
export class CohortExportDownloadError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'CohortExportDownloadError';
  }
}

export interface CohortExportErrorInfo {
  kind: CohortExportErrorKind;
  code: string | null;
  message: string;
}

const CODE_TO_KIND: Readonly<Record<string, CohortExportErrorKind>> = {
  'EXPORT.EXPIRED': 'expired',
  'EXPORT.REVOKED': 'revoked',
  'EXPORT.RECIPIENT.MISMATCH': 'recipient_mismatch',
  'EXPORT.DISCLOSURE.RECEIPT_UNAVAILABLE': 'receipt_unavailable',
  'EXPORT.NOT_FOUND': 'not_found',
  'EXPORT.STATE.CONFLICT': 'state_conflict',
  'EXPORT.PURPOSE.DISABLED': 'purpose_disabled',
  'RELEASE.OPERATION.DISABLED': 'disabled',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'disabled',
  RELEASE_AUTHORITY_UNAVAILABLE: 'disabled',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: 'intent_reused',
};

export const COHORT_EXPORT_ERROR_MESSAGES: Readonly<
  Record<CohortExportErrorKind, string>
> = {
  expired: 'This export has expired. Nothing was downloaded. Request a new export if you still need it.',
  revoked: 'Access to this export was removed. Nothing was downloaded.',
  recipient_mismatch: 'You are not a confirmed recipient of this export. Nothing was downloaded.',
  receipt_unavailable: 'The download could not be recorded, so it was not started. Nothing was downloaded. Try again later.',
  not_found: 'This export is not available to you. It may not exist, or your access may have changed.',
  state_conflict: 'This export changed state before your action could be applied. Refresh to see its current state.',
  purpose_disabled: 'This export purpose is not enabled for your school.',
  denied: 'You do not have permission to use exports.',
  disabled: 'Exports are not available right now.',
  intent_reused: 'This request conflicts with an earlier one. Close the dialog and start again.',
  offline: 'You are offline. Exports need a connection, and nothing is saved on this device.',
  incomplete_download: 'The download could not be completed. Nothing was saved. Try again.',
  unknown: 'Something went wrong. Nothing was downloaded. Try again.',
};

interface ErrorLike {
  code?: unknown;
  response?: { status?: unknown; data?: unknown };
}

/** Read the canonical envelope code from an axios-style error, if any. */
export function cohortExportErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  const data = (error as ErrorLike).response?.data;
  if (typeof data === 'object' && data !== null) {
    const envelope = (data as { error?: unknown }).error;
    if (typeof envelope === 'object' && envelope !== null) {
      const code = (envelope as { code?: unknown }).code;
      if (typeof code === 'string') return code;
    }
    const flat = (data as { code?: unknown }).code;
    if (typeof flat === 'string') return flat;
  }
  return null;
}

function statusOf(error: unknown): number | null {
  if (typeof error !== 'object' || error === null) return null;
  const status = (error as ErrorLike).response?.status;
  return typeof status === 'number' ? status : null;
}

export function classifyCohortExportError(
  error: unknown,
  online: boolean = typeof navigator === 'undefined' ? true : navigator.onLine,
): CohortExportErrorInfo {
  if (error instanceof CohortExportDownloadError) {
    return info('incomplete_download', null);
  }
  const code = cohortExportErrorCode(error);
  if (code && CODE_TO_KIND[code]) return info(CODE_TO_KIND[code], code);
  if (!online) return info('offline', code);
  const status = statusOf(error);
  if (status === 403) return info('denied', code);
  if (status === 404) return info('not_found', code);
  if (status === null && !code) {
    const network = (error as ErrorLike | null)?.code;
    if (network === 'ERR_NETWORK') return info('offline', null);
  }
  return info('unknown', code);
}

function info(kind: CohortExportErrorKind, code: string | null): CohortExportErrorInfo {
  return { kind, code, message: COHORT_EXPORT_ERROR_MESSAGES[kind] };
}
