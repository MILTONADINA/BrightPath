/**
 * Feature 21 view-state vocabulary and intent handling (FR-007, FR-003, FR-006).
 */
import { useCallback, useRef } from "react";
import { newIdentityIntentId } from "@/lib/api/identity/identity-api";
import type { IdentityOutcome } from "@/lib/api/identity/identity-error-map";

/** Every feature-21 view renders exactly one of these. */
export type IdentityViewState<T> =
  | { kind: "loading" }
  | { kind: "offline" }
  | { kind: "denied" }
  | { kind: "unavailable" }
  | { kind: "error"; requestId: string | null }
  | { kind: "conflict" }
  | { kind: "empty" }
  | { kind: "ready"; data: T };

/** Minimum 48 x 48 CSS px target (UX_SPEC section 7). */
export const IDENTITY_TARGET_SX = { minHeight: 48, minWidth: 48 } as const;

/** Map a read failure to the view state it renders. */
export function outcomeToViewState<T>(outcome: IdentityOutcome): IdentityViewState<T> {
  switch (outcome.kind) {
    case "offline":
      return { kind: "offline" };
    case "denied":
    case "refused":
      return { kind: "denied" };
    case "unavailable":
      return { kind: "unavailable" };
    case "conflict":
      return { kind: "conflict" };
    case "indeterminate":
    default:
      return { kind: "error", requestId: outcome.requestId };
  }
}

/**
 * One intent id per user intent. The same id is reused for every retry of an
 * unanswered request (so the server applies it at most once) and rotated only
 * after a definitive answer or when the inputs change.
 */
export function useIdentityIntent(): { current: () => string; rotate: () => void } {
  const ref = useRef<string | null>(null);
  const current = useCallback(() => {
    if (!ref.current) ref.current = newIdentityIntentId();
    return ref.current;
  }, []);
  const rotate = useCallback(() => {
    ref.current = null;
  }, []);
  return { current, rotate };
}

/** React Query options that forbid pausing, queueing or replaying a mutation. */
export const IDENTITY_MUTATION_OPTIONS = { networkMode: "always", retry: false } as const;

/** React Query options that keep identity reads out of the cache once unused. */
export const IDENTITY_QUERY_OPTIONS = {
  gcTime: 0,
  staleTime: 0,
  retry: false,
  networkMode: "always",
  refetchOnWindowFocus: false,
} as const;
