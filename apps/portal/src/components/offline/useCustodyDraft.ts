import { useCallback, useEffect, useRef, useState } from "react";
import {
  discardDraft,
  mayPersistLocally,
  PORTAL_CUSTODY_APPROVALS,
  readApprovedDraft,
  saveApprovedDraft,
  type DraftScope,
  type PortalCustodyApproval,
} from "@/lib/offline/portal-offline-custody";

/**
 * Approved local draft hook (feature 27 FR-006, FR-007, US-27.2;
 * BP-PORTAL-OFFLINE-BOUNDARY-001).
 *
 * A draft is bound to one principal, tenant and leaf school (DraftScope) and
 * exists only under a custody approval for that (workflow, data class) pair.
 * Without an approval the hook reports `denied` and persists nothing. Owner
 * decision O-27-2: PORTAL_CUSTODY_APPROVALS is empty in release 1, so every
 * workflow is denied; no workflow is wired to this hook until a custody
 * record, review and receipt exist.
 *
 * Reconnect never submits anything. `submit` is a new online action through a
 * caller-supplied BFF function with a fresh intent id; it is never a replay
 * of a stored request, and it refuses while offline.
 */

export type CustodyDraftStatus =
  /** No principal, tenant or leaf school is bound; nothing is read or kept. */
  | "unbound"
  /** No custody approval for this workflow and data class (release 1 default). */
  | "denied"
  /** Approved, nothing saved on this device. */
  | "empty"
  /** Approved, a draft is saved on this device only. */
  | "saved"
  /** The bound principal signed out or changed; this device holds nothing for it. */
  | "purged"
  /** Saving failed (quota or storage unavailable); nothing was kept. */
  | "error";

export interface CustodyDraftSubmission {
  readonly fields: Record<string, string>;
  /** Fresh per submission; never reused from an earlier attempt. */
  readonly intentId: string;
}

/** The caller's online BFF action. It must call the backend, never a local queue. */
export type CustodyDraftSubmitAction = (submission: CustodyDraftSubmission) => Promise<void>;

export type CustodyDraftSubmitResult =
  | { readonly submitted: true }
  | { readonly submitted: false; readonly reason: "offline" | "no_draft" | "denied" | "busy" | "failed" };

export interface UseCustodyDraftOptions {
  readonly approvals?: readonly PortalCustodyApproval[];
  readonly clock?: () => number;
  readonly isOnline?: () => boolean;
  readonly newIntentId?: () => string;
}

export interface UseCustodyDraftResult {
  readonly status: CustodyDraftStatus;
  readonly allowed: boolean;
  readonly fields: Record<string, string> | null;
  readonly submitting: boolean;
  readonly save: (fields: Record<string, string>) => boolean;
  readonly discard: () => void;
  readonly submit: (action: CustodyDraftSubmitAction) => Promise<CustodyDraftSubmitResult>;
}

function boundScope(scope: DraftScope | null | undefined): scope is DraftScope {
  return Boolean(scope && scope.principalId && scope.tenantId && scope.organizationId && scope.workflowId);
}

function defaultIntentId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  throw new Error("crypto.randomUUID is unavailable; refusing to mint a weak intent id");
}

function defaultOnline(): boolean {
  return typeof navigator === "undefined" ? false : navigator.onLine;
}

function scopeIdentity(scope: DraftScope | null | undefined): string | null {
  return boundScope(scope)
    ? [scope.workflowId, scope.principalId, scope.tenantId, scope.organizationId].join("\u0000")
    : null;
}

export function useCustodyDraft(
  scope: DraftScope | null | undefined,
  dataClass: string,
  options: UseCustodyDraftOptions = {},
): UseCustodyDraftResult {
  const approvals = options.approvals ?? PORTAL_CUSTODY_APPROVALS;
  const clock = options.clock ?? Date.now;
  const isOnline = options.isOnline ?? defaultOnline;
  const newIntentId = options.newIntentId ?? defaultIntentId;

  // Callers must pass stable `approvals`, `clock`, `isOnline` and `newIntentId` references.
  const bound: DraftScope | null = boundScope(scope) ? scope : null;
  const allowed = bound !== null && mayPersistLocally(bound.workflowId, dataClass, approvals);
  const identity = scopeIdentity(scope);

  const [fields, setFields] = useState<Record<string, string> | null>(null);
  const [status, setStatus] = useState<CustodyDraftStatus>(() =>
    !bound ? "unbound" : allowed ? "empty" : "denied",
  );
  const [submitting, setSubmitting] = useState(false);
  const previousIdentity = useRef<string | null>(identity);
  const inFlight = useRef(false);

  // Rebind on every scope change: never carry another principal's draft in memory.
  useEffect(() => {
    const prior = previousIdentity.current;
    previousIdentity.current = identity;
    if (!bound) {
      setFields(null);
      setStatus(prior !== null ? "purged" : "unbound");
      return;
    }
    if (!allowed) {
      setFields(null);
      setStatus("denied");
      return;
    }
    const existing = readApprovedDraft(bound, dataClass, clock(), approvals);
    setFields(existing);
    setStatus(existing ? "saved" : "empty");
    // identity captures every scope field; approvals/dataClass decide `allowed`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity, dataClass, allowed, approvals]);

  const save = useCallback(
    (next: Record<string, string>): boolean => {
      if (!bound || !allowed) return false;
      const result = saveApprovedDraft(bound, dataClass, next, clock(), approvals);
      if (!result.saved) {
        setStatus(result.reason === "storage_unavailable" ? "error" : "denied");
        return false;
      }
      setFields(next);
      setStatus("saved");
      return true;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [identity, dataClass, allowed, approvals, clock],
  );

  const discard = useCallback(() => {
    if (!bound) return;
    discardDraft(bound);
    setFields(null);
    setStatus(allowed ? "empty" : "denied");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity, allowed]);

  const submit = useCallback(
    async (action: CustodyDraftSubmitAction): Promise<CustodyDraftSubmitResult> => {
      if (!bound || !allowed) return { submitted: false, reason: "denied" };
      if (inFlight.current) return { submitted: false, reason: "busy" };
      if (!isOnline()) return { submitted: false, reason: "offline" };
      const current = readApprovedDraft(bound, dataClass, clock(), approvals);
      if (!current) {
        setFields(null);
        setStatus("empty");
        return { submitted: false, reason: "no_draft" };
      }
      inFlight.current = true;
      setSubmitting(true);
      try {
        await action({ fields: current, intentId: newIntentId() });
      } catch {
        // The draft stays local; the user may retry online or discard.
        return { submitted: false, reason: "failed" };
      } finally {
        inFlight.current = false;
        setSubmitting(false);
      }
      discardDraft(bound);
      setFields(null);
      setStatus("empty");
      return { submitted: true };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [identity, dataClass, allowed, approvals, clock, isOnline, newIntentId],
  );

  return { status, allowed, fields, submitting, save, discard, submit };
}
