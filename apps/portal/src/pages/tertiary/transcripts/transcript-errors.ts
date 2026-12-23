/**
 * Maps a backend error to one of the queue states (feature 90 Screen Requirements, States).
 * Clients discriminate by the registered error `code` first and fall back to HTTP status.
 * Copy is plain language: what happened and what to do next, no internal ids.
 */
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';
export type TranscriptErrorKind =
  | 'denied'
  | 'conflict'
  | 'not_configured'
  | 'not_found'
  | 'expired'
  | 'offline'
  | 'invalid'
  | 'unconfirmed'
  | 'error';

export interface TranscriptErrorInfo {
  kind: TranscriptErrorKind;
  status: number | null;
  code: string | null;
  message: string;
}

type ErrorShape = {
  response?: {
    status?: number;
    data?: { code?: unknown; error?: { code?: unknown }; message?: unknown };
  };
  status?: number;
  code?: string;
} | null;

const COPY: Record<string, string> = {
  'TRANSCRIPT.ISSUANCE.CONCURRENT':
    'Someone else changed this request while you were working. Reload to see the current state.',
  'TRANSCRIPT.SIGNER.UNCONFIGURED':
    'Official issuance is not configured: no transcript signer is set up for this institution.',
  'TRANSCRIPT.TTL.NOT_CONFIGURED':
    'Retrieval is not configured: the institution has not set how long a download link lasts.',
  'TRANSCRIPT.RETRIEVAL.EXPIRED': 'The retrieval window for this transcript has closed.',
  'TRANSCRIPT.REQUEST.NOT_ISSUABLE': 'This request is no longer open for issuance.',
  'TRANSCRIPT.ISSUER.SAME_AS_PREPARER':
    'You prepared this request, so another issuer must issue it.',
  'TRANSCRIPT.SOURCE.NOT_FROZEN':
    'There is no published GPA projection to freeze the transcript source from.',
  'TRANSCRIPT.SIGNATURE.INVALID': 'The signed bytes did not verify, so nothing was issued.',
  'TRANSCRIPT.SCOPE.FINAL_NOT_PERMITTED':
    'A final transcript needs the issuer completeness rule to be satisfied.',
  'TRANSCRIPT.SCOPE.AS_OF_REQUIRED': 'An interim transcript must state its as-of boundary.',
  'TRANSCRIPT.AUTHENTICITY.ISSUANCE_REQUIRED':
    'An official label needs a signed issuance. Issue the transcript instead.',
  'TRANSCRIPT.AUTHENTICITY.SEAL_ON_UNOFFICIAL': 'An unofficial transcript cannot carry a seal.',
  'DISCLOSURE.NOT_AUTHORIZED':
    'Disclosure to this recipient for this purpose is not authorized. Record an authorization first.',
  'DISCLOSURE.RESELECTION_REQUIRED':
    'The purpose or recipient was not selected for this request. Select them again.',
};

const KIND_COPY: Record<TranscriptErrorKind, string> = {
  denied: 'You do not have permission to do this.',
  conflict: 'This request changed since you loaded it. Reload to see the current state.',
  not_configured: 'This transcript operation is not configured for your institution yet.',
  not_found: 'This transcript request or issuance could not be found.',
  expired: 'The retrieval window for this transcript has closed.',
  offline: 'You are offline. Transcript issuance and delivery need a connection.',
  invalid: 'Some details were not accepted. Check them and try again.',
  unconfirmed:
    'We could not confirm whether this was saved. Try again: the retry sends the same request and cannot apply it twice.',
  error: 'Something went wrong. Try again.',
};

function codeOf(err: ErrorShape): string | null {
  const body = err?.response?.data;
  if (typeof body?.code === 'string') return body.code;
  if (typeof body?.error?.code === 'string') return body.error.code;
  return null;
}

function kindOf(code: string | null, status: number | null, err: ErrorShape): TranscriptErrorKind {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (!err?.response && (err?.code === 'ERR_NETWORK' || offline)) return 'offline';
  if (code === 'TRANSCRIPT.SIGNER.UNCONFIGURED' || code === 'TRANSCRIPT.TTL.NOT_CONFIGURED') {
    return 'not_configured';
  }
  if (code === 'TRANSCRIPT.RETRIEVAL.EXPIRED' || status === 410) return 'expired';
  if (code?.startsWith('DISCLOSURE.') || status === 401 || status === 403) return 'denied';
  if (status === 503) return 'not_configured';
  if (status === 409) return 'conflict';
  if (status === 404) return 'not_found';
  if (status === 400 || status === 422) return 'invalid';
  return 'error';
}

export function classifyTranscriptError(error: unknown): TranscriptErrorInfo {
  const err = (error ?? null) as ErrorShape;
  const status = err?.response?.status ?? err?.status ?? null;
  const code = codeOf(err);
  const kind = kindOf(code, status, err);
  return { kind, status, code, message: (code && COPY[code]) || KIND_COPY[kind] };
}

/**
 * Classify a failed WRITE (INV-VERIFY-191). A registered code keeps its copy;
 * otherwise no answer, a 408 or a 5xx (including an uncoded 503, which a read
 * shows as "not configured") may have been applied, so it is `unconfirmed`
 * and the dialog's retry reuses its intent.
 */
export function classifyTranscriptSaveError(error: unknown): TranscriptErrorInfo {
  const info = classifyTranscriptError(error);
  if ((info.code && COPY[info.code]) || !isSaveOutcomeUnknown(error)) return info;
  return { ...info, kind: 'unconfirmed', message: KIND_COPY.unconfirmed };
}
