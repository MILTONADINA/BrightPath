/**
 * FEATURE-30 portal helpers. The portal never decides authority: every visible
 * action comes from the server's capability decision, and a role label or
 * rank is never consulted here (CLAUDE.md rule 10).
 */
import { backendApi } from "@/lib/api/backendApi";
import { isSaveOutcomeUnknown } from "@/lib/domain-persistence/save-outcome";

export interface AccessDecision {
  allowed: boolean;
  operationId: string;
  grantId?: string;
  reason?: string;
}

export interface GrantDelivery {
  id: string;
  channel: string;
  state: "PENDING" | "SENT" | "FAILED";
  failure_code: string | null;
  attempted_at: string | null;
}

export interface GrantDeliveriesResponse {
  grant_status: "ACTIVE" | "REVOKED" | "SUPERSEDED";
  deliveries: GrantDelivery[];
}

export interface ComposerOptions {
  organization_id: string;
  scope_kind: "SCHOOL";
  operations: string[];
  authority_stamp: string;
}

/** The registered code of a backend error envelope, if any. */
export function errorCode(error: unknown): string | null {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (!data || typeof data !== "object") return null;
  const envelope = (data as { error?: { code?: unknown }; code?: unknown });
  const code = envelope.error?.code ?? envelope.code;
  return typeof code === "string" ? code : null;
}

export const OPERATION_DISABLED = "RELEASE.OPERATION.DISABLED";

/** Asks the server whether the caller may perform each operation at this school. */
export async function checkOperations(
  operationIds: readonly string[],
  organizationId: string | null,
): Promise<Record<string, AccessDecision>> {
  const entries = await Promise.all(
    operationIds.map(async (operationId) => {
      try {
        const { data } = await backendApi.post<AccessDecision>("/access/permissions/check", {
          operation_id: operationId,
          ...(organizationId ? { organization_id: organizationId } : {}),
        });
        return [operationId, data] as const;
      } catch {
        // Fail closed: an unreachable check hides the action.
        return [operationId, { allowed: false, operationId, reason: "UNAVAILABLE" }] as const;
      }
    }),
  );
  return Object.fromEntries(entries);
}

/** Plain-language label for an operation id; the id stays visible for exactness. */
export function operationLabel(operationId: string): string {
  if (operationId === 'tertiary.accommodation.read') return 'Read and draft private exam arrangements';
  if (operationId === 'tertiary.accommodation.approve') return 'Review and approve exam arrangements';
  const parts = operationId.split(".");
  return parts.slice(1).join(" ").replace(/_/g, " ");
}

/* ---------- Access screens (FEATURE-30 US-30.3, US-30.4, US-30.5, FR-017) ---------- */

/** One grant row as the server returns it; provenance is granted_by, parent and created_at. */
export interface AccessGrant {
  id: string;
  scope_kind: "SCHOOL" | "TENANT";
  organization_id: string | null;
  principal_id: string;
  operations: string[];
  purposes: string[];
  forbidden_purposes: string[];
  delegable: boolean;
  mfa_condition: "NONE" | "REQUIRED";
  effective_from: string;
  effective_to: string | null;
  status: "ACTIVE" | "REVOKED" | "SUPERSEDED";
  version: number;
  parent_grant_id: string | null;
  granted_by: string;
  created_at: string;
}

export interface AccessGrantPage {
  items: AccessGrant[];
  next_cursor: string | null;
}

export interface DelegableOperation {
  operationId: string;
  organizationId: string | null;
  forbiddenPurposes: string[];
  mfaCondition: "NONE" | "REQUIRED";
}

export interface DelegableSet {
  canIssue: boolean;
  scopeKind: "SCHOOL" | "TENANT";
  organizationId: string | null;
  operations: DelegableOperation[];
  authorityStamp: string;
}

export type ExitItemState = "PENDING" | "DONE" | "FAILED" | "PRESERVED" | "OPEN_ELSEWHERE";

export interface ExitWorkItem {
  kind: "GRANTS" | "SESSIONS" | "ASSETS" | "HANDOVER" | "RETENTION" | "PAYROLL_RECOVERY";
  state: ExitItemState;
  detail: string | null;
  updated_at: string;
}

export interface ExitChecklist {
  id: string;
  organization_id: string;
  principal_id: string;
  effective_at: string;
  status: "SCHEDULED" | "FENCED" | "ATTENTION";
  items: ExitWorkItem[];
}

/** Server refusal codes for grant changes, mapped to plain words. Unknown codes fall back. */
export const GRANT_REFUSAL_MESSAGES: Record<string, string> = {
  "ACCESS.GRANT.CEILING_EXCEEDED": "You can grant only what you can do yourself.",
  "ACCESS.GRANT.SELF_ESCALATION": "You cannot change your own access.",
  "ACCESS.GRANT.DUPLICATE": "This person already has this access for that period.",
  "ACCESS.GRANT.DUTY_CONFLICT": "These duties must be held by different people.",
  "ACCESS.GRANT.STALE_GRANTOR": "Your own access changed. Reload and try again.",
  "ACCESS.GRANT.VERSION_CONFLICT": "This access changed since you opened it. Reload to see the current version.",
  "ACCESS.GRANT.NOT_NARROWER": "A narrowing can only remove access, not add it.",
  "ACCESS.GRANT.NOT_FOUND": "This access is not available to you.",
  "ACCESS.OPERATION.NOT_DELEGABLE": "You can grant only what you can do yourself.",
  "ACCESS.AUTHORITY.DENIED": "You are not allowed to make this change.",
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: "This request was already sent with different details. Start again.",
  [OPERATION_DISABLED]: "This change is not available yet.",
};

/**
 * Client label for the step-up the backend's RecentReauthGuard requires before
 * any grant change. The guard answers 401 without a registered code today.
 */
export const REAUTH_REQUIRED = "REAUTH_REQUIRED";
export const REAUTH_MESSAGE = "Confirm it is you (password and a fresh code), then try again.";

/** A 401 from a grant change is the recent re-authentication step-up, not a login loss. */
export function refusalCode(error: unknown): string | null {
  const status = (error as { response?: { status?: number } })?.response?.status;
  if (status === 401) return REAUTH_REQUIRED;
  return errorCode(error);
}

export function refusalMessage(error: unknown): string {
  const code = refusalCode(error);
  if (code === REAUTH_REQUIRED) return REAUTH_MESSAGE;
  return (code && GRANT_REFUSAL_MESSAGES[code]) ?? "The change was not made. Nothing was changed.";
}

/**
 * INV-VERIFY-191: no answer, a 408 or a 5xx that carries no registered refusal
 * code leaves a grant change unconfirmed (it may have been applied), so the
 * dialog keeps its intent for the resend instead of showing a refusal.
 */
export function isUnconfirmedChange(error: unknown): boolean {
  const code = refusalCode(error);
  if (code && (code === REAUTH_REQUIRED || GRANT_REFUSAL_MESSAGES[code])) return false;
  return isSaveOutcomeUnknown(error);
}

/** The X-Request-Id of a failed response, shown so support can find the request. */
export function correlationId(error: unknown): string | null {
  const headers = (error as { response?: { headers?: Record<string, unknown> } })?.response?.headers;
  const id = headers?.["x-request-id"];
  return typeof id === "string" ? id : null;
}

/** Effectful requests carry the same intent in the body and the Idempotency-Key header. */
function idempotent(intentId: string) {
  return { headers: { "Idempotency-Key": intentId } };
}

export async function listGrants(organizationId: string, cursor?: string | null, principalId?: string) {
  const params = { organization_id: organizationId, limit: 25, ...(cursor ? { cursor } : {}), ...(principalId ? { principal_id: principalId } : {}) };
  return (await backendApi.get<AccessGrantPage>("/access/grants", { params })).data;
}

export async function getDelegable(organizationId: string) {
  const params = { scope_kind: "SCHOOL", organization_id: organizationId };
  return (await backendApi.get<DelegableSet>("/access/grants/delegable", { params })).data;
}

export interface IssueGrantInput {
  intent_id: string;
  principal_id: string;
  organization_id: string;
  operations: string[];
  mfa_condition: "NONE" | "REQUIRED";
  effective_from?: string;
  effective_to?: string;
  grantor_authority_stamp: string;
}

export async function issueGrant(input: IssueGrantInput) {
  return (await backendApi.post("/access/grants", { ...input, scope_kind: "SCHOOL" }, idempotent(input.intent_id))).data;
}

export interface GrantTransitionInput {
  intent_id: string;
  expected_version: number;
  effective_at?: string;
  reason?: string;
  operations?: string[];
}

export async function narrowGrant(grantId: string, input: GrantTransitionInput) {
  return (await backendApi.post(`/access/grants/${grantId}/narrowings`, input, idempotent(input.intent_id))).data;
}

export async function revokeGrant(grantId: string, input: Omit<GrantTransitionInput, "operations">) {
  return (await backendApi.post(`/access/grants/${grantId}/revocations`, input, idempotent(input.intent_id))).data;
}

export async function getExit(exitId: string, organizationId: string) {
  const params = { organization_id: organizationId };
  return (await backendApi.get<ExitChecklist>(`/access/exits/${exitId}`, { params })).data;
}

export interface ScheduleExitInput {
  intent_id: string;
  principal_id: string;
  organization_id: string;
  effective_at: string;
}

export async function scheduleExit(input: ScheduleExitInput) {
  return (await backendApi.post<{ fence: { id: string } }>("/access/exits", input, idempotent(input.intent_id))).data;
}

/** A datetime-local value ("2026-11-12T08:00") as an ISO instant, or undefined when empty. */
export function toIsoInstant(local: string): string | undefined {
  if (!local) return undefined;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
