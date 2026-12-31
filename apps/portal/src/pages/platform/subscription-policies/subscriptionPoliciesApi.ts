/**
 * Feature 93 FR-017: typed client of the platform subscription policy routes.
 * The wire shapes mirror the backend DTO and rows: the response schema is open
 * in backend/openapi.json.
 */
import { backendApi } from "@/lib/api/backendApi";

const BASE = "/platform/subscription-policies";

/**
 * The operations every restricted school keeps whatever a policy says (backend
 * MINIMUM_RIGHTS_OPERATIONS, feature 93 FR-010). Shown, not chosen.
 */
export const ALWAYS_KEPT: readonly string[] = [
  "Sign-in",
  "Account recovery",
  "Billing dispute",
  "Reading the subscription",
  "Reading the school's own records",
  "Requesting the return of data",
  "Safety and emergency messages",
  "Reconciling a payment",
];

export interface SchoolOption {
  id: string;
  name: string;
}

export interface PolicyRow {
  id: string;
  tenant_id: string | null;
  effective_at: string;
  reason: string;
  policy_version?: number;
  published_at?: string | null;
}

export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

export interface DraftBody {
  intent_id: string;
  tenant_id?: string;
  grace_period_hours?: number;
  notice_hours?: number;
  appeal_window_hours?: number;
  skew_tolerance_seconds: number;
  outage_rule?: string;
  allows_immediate_cancel: boolean;
  minimum_rights: string[];
  effective_at: string;
  reason: string;
}

async function read<T>(path: string, cursor?: string): Promise<Page<T>> {
  const { data } = await backendApi.get<Page<T>>(path, {
    params: { limit: 100, ...(cursor ? { cursor } : {}) },
  });
  return data;
}

export const listVersions = (cursor?: string) => read<PolicyRow>(BASE, cursor);
export const listDrafts = (cursor?: string) => read<PolicyRow>(`${BASE}/drafts`, cursor);

/** Every school, one page of 100 at a time. */
export async function listSchools(): Promise<SchoolOption[]> {
  const schools: SchoolOption[] = [];
  let cursor: string | undefined;
  do {
    const next: Page<SchoolOption> = await read<SchoolOption>(`${BASE}/school-options`, cursor);
    schools.push(...next.items);
    cursor = next.next_cursor ?? undefined;
  } while (cursor);
  return schools;
}

export async function draftPolicy(body: DraftBody): Promise<void> {
  await backendApi.post(`${BASE}/drafts`, body);
}

export async function publishDraft(draftId: string): Promise<void> {
  await backendApi.post(`${BASE}/drafts/${encodeURIComponent(draftId)}/publication`);
}

export function refusalCode(error: unknown): string | undefined {
  const data = (error as { response?: { data?: { error?: { code?: string }; code?: string } } }).response?.data;
  return data?.error?.code ?? data?.code;
}

/** The words of a failed request: a failure is never shown as an empty list. */
export function failureText(error: unknown): string {
  const code = refusalCode(error);
  const status = (error as { response?: { status?: number } }).response?.status;
  if (code === "RELEASE.OPERATION.DISABLED" || code === "RELEASE_AUTHORITY_UNAVAILABLE") {
    return "This is not available in this release.";
  }
  if (code === "AUTH.ELEVATION.REQUIRED" || code === "LIFECYCLE.STEP_UP.REQUIRED") {
    return "Verification was not completed. Nothing was changed.";
  }
  if (code === "SAAS.POLICY.ALREADY_PUBLISHED") return "This draft is already published.";
  if (status === 401 || status === 403) return "You do not have access to this.";
  if (status === 400) return "Check the values. A new version must take effect after the latest one.";
  return "Something went wrong. Try again.";
}
