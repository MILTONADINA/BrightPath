/**
 * Intent reuse for the feature 93 cancel flow (FR-011, Failure Modes
 * "Network loss during cancel").
 *
 * One content for one subscription keeps one intent_id while the page is open:
 * across a step-up resend, a lost response and an edit that is undone, so the
 * server returns the one CancellationRecord. Other content, or another
 * subscription, gets its own.
 */

import { useCallback, useRef } from 'react';
import { newIntentId, type CancellationRequest } from '@/lib/api/saas-lifecycle';

export function cancellationRequestKey(subscriptionId: string, request: CancellationRequest): string {
  return JSON.stringify([subscriptionId, request.base_version, request.effective_at, request.reason.trim()]);
}

/** Pure form of the rule, used by the hook and by tests. */
export function intentForContent(
  minted: Map<string, string>,
  key: string,
  mint: () => string = newIntentId,
): string {
  const held = minted.get(key);
  if (held) return held;
  const intentId = mint();
  minted.set(key, intentId);
  return intentId;
}

export function useCancellationIntent(subscriptionId: string) {
  const minted = useRef(new Map<string, string>());

  const intentFor = useCallback(
    (request: CancellationRequest): string =>
      intentForContent(minted.current, cancellationRequestKey(subscriptionId, request)),
    [subscriptionId],
  );

  /** The server holds this intent for other content: never send it again. */
  const forget = useCallback(
    (request: CancellationRequest) => {
      minted.current.delete(cancellationRequestKey(subscriptionId, request));
    },
    [subscriptionId],
  );

  return { intentFor, forget };
}
