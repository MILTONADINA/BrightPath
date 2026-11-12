/**
 * Stable intent identity for staff mutations (feature 88).
 *
 * One intent id is kept for one exact payload, so a retry after a lost
 * response, a timeout or a 5xx replays the same operation. Editing the
 * payload, or a confirmed success, starts a new intent.
 */
import { useCallback, useRef, useState } from 'react';

export function newIntentId(): string {
  return crypto.randomUUID();
}

export function useIntentId(payloadDigest: string) {
  const ref = useRef<{ digest: string; id: string } | null>(null);
  const [, bump] = useState(0);
  if (!ref.current || ref.current.digest !== payloadDigest) {
    ref.current = { digest: payloadDigest, id: newIntentId() };
  }
  const renew = useCallback(() => {
    ref.current = null;
    bump((n) => n + 1);
  }, []);
  return { intentId: ref.current.id, renew };
}

/** Parses a comma/newline separated key list, trimming blanks and duplicates. */
export function parseKeyList(raw: string): string[] {
  const seen = new Set<string>();
  for (const part of raw.split(/[\n,]/)) {
    const key = part.trim();
    if (key) seen.add(key);
  }
  return [...seen];
}

/** Whole non-negative integer or undefined (blank input means "not given"). */
export function parseWhole(raw: string): number | undefined {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return undefined;
  return Number(text);
}

/** Formats a hundredths integer (credits, contact hours) for display. */
export function formatHundredths(value: number): string {
  return (value / 100).toFixed(2);
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
