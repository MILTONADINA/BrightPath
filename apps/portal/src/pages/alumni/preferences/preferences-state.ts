/**
 * Error classification, connectivity and intent helpers for the Communication
 * preferences screen (feature 47). Online-only: nothing is cached or queued on
 * the device (spec "Security, Privacy & Offline").
 */

import * as React from 'react';
import { newConsentIntentId } from '@/lib/api/alumni-consents';
import {
  ABSENT_CODES,
  CODE_MESSAGES,
  INDETERMINATE_NOTICE,
  NOTHING_TO_WITHDRAW,
  OFFLINE_NOTICE,
  UNKNOWN_NOTICE,
  type PrefErrorKind,
  type PrefMessage,
} from './preferences-copy';

interface ErrorShape {
  response?: { data?: unknown };
}

/**
 * Reads `error.code` from the canonical envelope, or a top-level `code`
 * (the idempotency conflict is a raw Nest ConflictException body).
 */
export function preferenceErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  const body = (error as ErrorShape).response?.data;
  if (typeof body !== 'object' || body === null) return null;
  const envelope = (body as { error?: { code?: unknown } }).error;
  if (envelope && typeof envelope.code === 'string') return envelope.code;
  const top = (body as { code?: unknown }).code;
  return typeof top === 'string' ? top : null;
}

export interface PrefError {
  kind: PrefErrorKind;
  code: string | null;
  message: PrefMessage;
}

export function classifyPreferenceError(error: unknown): PrefError {
  const code = preferenceErrorCode(error);
  if (code && ABSENT_CODES.includes(code)) return { kind: 'absent', code, message: UNKNOWN_NOTICE };
  if (code === 'ALUMNI.RELATIONSHIP.NOT_FOUND') {
    return { kind: 'no_relationship', code, message: UNKNOWN_NOTICE };
  }
  if (code === 'ALUMNI.CONSENT.NOT_FOUND') {
    return { kind: 'nothing_to_withdraw', code, message: NOTHING_TO_WITHDRAW };
  }
  if (code === 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST') {
    return { kind: 'conflict', code, message: CODE_MESSAGES[code] };
  }
  if (code && Object.prototype.hasOwnProperty.call(CODE_MESSAGES, code)) {
    return { kind: 'error', code, message: CODE_MESSAGES[code] };
  }
  const hasResponse =
    typeof error === 'object' && error !== null && (error as ErrorShape).response !== undefined;
  if (!hasResponse) {
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return offline
      ? { kind: 'offline', code, message: OFFLINE_NOTICE }
      : { kind: 'indeterminate', code, message: INDETERMINATE_NOTICE };
  }
  return { kind: 'error', code, message: UNKNOWN_NOTICE };
}

/** Tracks the browser's connectivity; preferences are connected-only. */
export function useOnline(): boolean {
  const [online, setOnline] = React.useState(
    () => typeof navigator === 'undefined' || navigator.onLine !== false,
  );
  React.useEffect(() => {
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

/**
 * One client intent per semantic change. A retry of the same change (for
 * example after no response) reuses it so the server replays; any different
 * change, a committed success or an idempotency conflict starts a fresh one.
 */
export function useConsentIntent() {
  const current = React.useRef<{ key: string; id: string } | null>(null);
  const intentFor = React.useCallback((payloadKey: string): string => {
    if (current.current && current.current.key === payloadKey) return current.current.id;
    const id = newConsentIntentId();
    current.current = { key: payloadKey, id };
    return id;
  }, []);
  const renew = React.useCallback(() => {
    current.current = null;
  }, []);
  return { intentFor, renew };
}
