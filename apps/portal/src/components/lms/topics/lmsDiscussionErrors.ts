/**
 * Maps a failed feature-67 call to what the screen shows. Discrimination is by
 * the server's typed `code`, never by HTTP status, and the text carries no
 * protected identifier. A disabled operation, a release-authority outage or a
 * missing capability renders the unavailable state (no existence leak). The
 * spec's working labels (DISCUSSION_AUDIENCE_DENIED, PREREQUISITE_CYCLE, ...)
 * are accepted as aliases until feature 53 registers every code.
 */

import { useEffect, useState } from 'react';
import {
  LMS_ERROR_CODE,
  LMS_RELEASE_UNAVAILABLE_CODES,
  readLmsApiError,
} from '@/lib/api/lms/topics';

export type LmsFailureKind =
  | 'unavailable'
  | 'audience_denied'
  | 'stale'
  | 'not_draft'
  | 'rejected'
  | 'cycle'
  | 'invalid'
  | 'unknown';

export interface LmsFailure {
  kind: LmsFailureKind;
  code?: string;
  message: string;
  details: Record<string, unknown> | null;
}

const UNAVAILABLE_MESSAGE =
  'This operation is not available for your school yet. Nothing was saved.';

export function describeLmsFailure(error: unknown): LmsFailure {
  const { code, details } = readLmsApiError(error);
  const d = details ?? null;
  if (code && LMS_RELEASE_UNAVAILABLE_CODES.includes(code)) {
    return { kind: 'unavailable', code, message: UNAVAILABLE_MESSAGE, details: d };
  }
  switch (code) {
    // RolesGuard role refusal (OPERATION.NOT_PERMITTED, registered code, BP-ERROR-CONTRACT-001).
    case LMS_ERROR_CODE.FORBIDDEN:
    case 'OPERATION.NOT_PERMITTED':
    case LMS_ERROR_CODE.NOT_FOUND:
    case 'NOT_FOUND':
      return { kind: 'unavailable', code, message: UNAVAILABLE_MESSAGE, details: d };
    case LMS_ERROR_CODE.AUDIENCE_DENIED:
    case 'DISCUSSION_AUDIENCE_DENIED':
      return {
        kind: 'audience_denied',
        code,
        message:
          'Publication was denied: the author is no longer a current participant of this class or course. The draft and its history are kept.',
        details: d,
      };
    case LMS_ERROR_CODE.STALE_VERSION:
    case 'MODERATION_STALE_VERSION':
    case LMS_ERROR_CODE.PREREQUISITE_VERSION_CONFLICT:
      return {
        kind: 'stale',
        code,
        message:
          'This item changed since you opened it. Reload it and try again; nothing was changed.',
        details: d,
      };
    case LMS_ERROR_CODE.TOPIC_NOT_DRAFT:
      return {
        kind: 'not_draft',
        code,
        message: 'Only a draft topic can be published. This topic is no longer a draft.',
        details: d,
      };
    case LMS_ERROR_CODE.CONTENT_REJECTED:
    case 'CONTENT_TOO_LARGE':
      return {
        kind: 'rejected',
        code,
        message:
          'The text was rejected: remove scripts, unsafe links or extra links and keep it within the length limit.',
        details: d,
      };
    case LMS_ERROR_CODE.PREREQUISITE_CYCLE:
    case 'PREREQUISITE_CYCLE':
      return {
        kind: 'cycle',
        code,
        message: 'The prerequisite graph contains a cycle and was not saved.',
        details: d,
      };
    case LMS_ERROR_CODE.INTENT_CONFLICT:
    case LMS_ERROR_CODE.INVALID_TARGET:
    case LMS_ERROR_CODE.PREREQUISITE_MODULE_INVALID:
      return {
        kind: 'invalid',
        code,
        message: 'The request does not match this course or item. Nothing was changed.',
        details: d,
      };
    default:
      return {
        kind: 'unknown',
        code,
        message: 'The request did not complete. Check your connection and try again.',
        details: d,
      };
  }
}

/** Browser connectivity for the online-only notice; nothing is queued while offline. */
export function useLmsOnline(): boolean {
  const [online, setOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}
