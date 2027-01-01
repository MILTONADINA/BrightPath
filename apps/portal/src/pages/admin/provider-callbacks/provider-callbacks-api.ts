/**
 * Feature 55 US-55.1 - operator reads and reconciliation of provider
 * callback receipts. Backend API only (`backendApi`): no Supabase access,
 * no local queue, nothing retried behind the operator's back.
 */
import { backendApi } from "@/lib/api/backend-api-client";

export const RECEIPT_STATES = [
  "RECEIVED",
  "APPLIED",
  "DUPLICATE",
  "CONFLICT",
  "RECONCILED",
  "REJECTED_LATE",
] as const;

/** Outcomes an operator may record; reconciliation never applies an effect. */
export const RECONCILE_OUTCOMES = ["RECONCILED", "REJECTED_LATE"] as const;
export type ReconcileOutcome = (typeof RECONCILE_OUTCOMES)[number];

export const REASON_MIN = 3;
export const REASON_MAX = 500;

/** GET /integrations/callbacks/receipts/:id (ApiProviderObservabilityReceiptDto). */
export interface CallbackReceipt {
  id: string;
  provider_operation: string;
  contract_version: number;
  environment: string;
  state: string;
  received_at: string;
  duplicate_count: number;
  version: number;
  retained_result: Record<string, unknown>;
  organization_id: string | null;
  open_reconciliations: number;
}

export interface ReconcileInput {
  intentId: string;
  baseVersion: number;
  outcome: ReconcileOutcome;
  reason: string;
}

/** Distinct, non-overlapping screen states for a failed request. */
export type CallbackFailure =
  | "offline"
  | "denied"
  | "not_found"
  | "disabled"
  | "stale"
  | "degraded"
  | "rate_limited"
  | "invalid"
  | "error";

/** One row of GET /integrations/callbacks/receipts. */
export interface ReceiptSummary {
  id: string;
  provider_operation: string;
  environment: string;
  state: string;
  received_at: string;
}

export interface ReceiptPage {
  items: ReceiptSummary[];
  next_cursor: string | null;
}

export const RECEIPT_PAGE_SIZE = 25;

/** The acting school: the server only ever narrows to it. */
const actingAt = (school: string) => ({ "x-school-id": school });

export async function fetchReceiptPage(
  school: string,
  cursor: string | null,
): Promise<ReceiptPage> {
  const { data } = await backendApi.get<ReceiptPage>("/integrations/callbacks/receipts", {
    params: { limit: RECEIPT_PAGE_SIZE, ...(cursor ? { cursor } : {}) },
    headers: actingAt(school),
  });
  return data;
}

export async function fetchReceipt(school: string, id: string): Promise<CallbackReceipt> {
  const { data } = await backendApi.get<CallbackReceipt>(
    `/integrations/callbacks/receipts/${encodeURIComponent(id)}`,
    { headers: actingAt(school) },
  );
  return data;
}

/**
 * POST .../reconcile. The Idempotency-Key header and body intent_id carry the
 * same client intent, so a retried submission can never record twice.
 */
export async function reconcileReceipt(
  school: string,
  id: string,
  input: ReconcileInput,
): Promise<unknown> {
  const { data } = await backendApi.post(
    `/integrations/callbacks/receipts/${encodeURIComponent(id)}/reconcile`,
    {
      intent_id: input.intentId,
      base_version: input.baseVersion,
      outcome: input.outcome,
      reason: input.reason.trim(),
    },
    { headers: { "Idempotency-Key": input.intentId, ...actingAt(school) } },
  );
  return data;
}

type ErrorLike = {
  response?: { status?: number; data?: { error?: { code?: unknown } } };
};

/** Map a failure to one screen state. Discriminates by code, then status. */
export function classifyCallbackFailure(
  error: unknown,
  online: boolean = typeof navigator === "undefined" ? true : navigator.onLine,
): CallbackFailure {
  const response = (error as ErrorLike | null)?.response;
  if (!response) return online ? "error" : "offline";
  const code = response.data?.error?.code;
  if (code === "OPERATION.NOT_PERMITTED") return "denied";
  if (code === "RELEASE.OPERATION.DISABLED") return "disabled";
  if (code === "PROVIDER.CALLBACK.RECEIPT_STALE") return "stale";
  if (code === "PROVIDER.CALLBACK.UNAVAILABLE") return "degraded";
  if (code === "ABUSE.BUDGET.EXCEEDED") return "rate_limited";
  switch (response.status) {
    case 403:
      return "denied";
    case 404:
      return "not_found";
    case 409:
      return "stale";
    case 400:
    case 422:
      return "invalid";
    case 429:
      return "rate_limited";
    case 502:
    case 503:
    case 504:
      return "degraded";
    default:
      return "error";
  }
}

export const FAILURE_COPY: Record<
  CallbackFailure,
  { severity: "error" | "warning" | "info"; title: string; body: string }
> = {
  offline: {
    severity: "warning",
    title: "You are offline",
    body: "Receipts and reconciliation need a connection. Nothing is saved or queued on this device; try again when you are back online.",
  },
  denied: {
    severity: "info",
    title: "Access not granted",
    body: "Your account does not hold the provider-callback capability for this act. Ask your school administrator if you need it.",
  },
  not_found: {
    severity: "info",
    title: "No receipt found",
    body: "This receipt is no longer available at this school.",
  },
  disabled: {
    severity: "info",
    title: "Provider callbacks are not enabled",
    body: "This release does not admit provider callbacks yet.",
  },
  stale: {
    severity: "warning",
    title: "The receipt changed",
    body: "Someone else updated this receipt. Look it up again, review the new state and then reconcile.",
  },
  degraded: {
    severity: "warning",
    title: "Provider callbacks are degraded",
    body: "The callback service is temporarily unavailable. Nothing was recorded; try again shortly.",
  },
  rate_limited: {
    severity: "warning",
    title: "Too many requests",
    body: "Please wait a moment before trying again.",
  },
  invalid: {
    severity: "error",
    title: "Request not accepted",
    body: "Check the outcome and reason, then try again.",
  },
  error: {
    severity: "error",
    title: "Something went wrong",
    body: "The request failed. Nothing was recorded; try again.",
  },
};

/** Coarse, locale-safe age of a receipt ("5 min", "3 h", "2 d"). */
export function receiptAge(receivedAt: string, now: number = Date.now()): string {
  const ms = now - Date.parse(receivedAt);
  if (!Number.isFinite(ms) || ms < 0) return "Unknown";
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return "Under 1 min";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.floor(hours / 24)} d`;
}

export function newIntentId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
