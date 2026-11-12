import { backendApi } from "@/lib/backend-api";

/**
 * Feature 62 authority endpoints (FR-009/010/013/014). Every call goes to the
 * NestJS backend; the portal never decides authority. Mutations carry an
 * Idempotency-Key equal to the body intent_id, generated once per user action
 * so a retry of the same action replays instead of repeating.
 */

export interface PageMeta {
  total: number;
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export interface Page<T> {
  data: T[];
  meta: PageMeta;
}

export interface CurrencyLine {
  currency: string | null;
  status: string;
  invoice_count: number;
  total_amount: string;
  amount_paid: string;
}

export interface NetworkLeafReport {
  organization_id: string;
  name: string;
  lines: CurrencyLine[];
}

export interface NetworkReportPage extends Page<NetworkLeafReport> {
  not_shown: string;
}

export interface StaffAssignment {
  id: string;
  organization_id: string;
  staff_user_id: string;
  operation_id: string;
  effective_from: string;
  effective_to: string | null;
  revoked_at: string | null;
  revocation_reason: string | null;
  created_at: string;
}

export interface MerchantBinding {
  id: string;
  organization_id: string;
  provider_operation_id: string;
  environment: string;
  merchant_owner_ref: string;
  merchant_account_ref: string;
  state: "proposed" | "active" | "superseded" | "revoked";
  binding_digest: string;
  proposed_by: string;
  approved_by: string | null;
  effective_from: string | null;
  effective_to: string | null;
  revoked_at: string | null;
  created_at: string;
}

/** Unwraps the backend response envelope when present. */
function unwrap<T>(body: unknown): T {
  if (body && typeof body === "object" && "data" in body && "success" in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

export function newIntentId(): string {
  return crypto.randomUUID();
}

async function mutate<T>(path: string, body: { intent_id: string } & Record<string, unknown>): Promise<T> {
  const response = await backendApi.post(path, body, {
    headers: { "Idempotency-Key": body.intent_id },
  });
  return unwrap<T>(response.data);
}

async function read<T>(path: string, params: Record<string, string | number | undefined>): Promise<T> {
  const response = await backendApi.get(path, { params });
  return unwrap<T>(response.data);
}

export const networkAuthorityApi = {
  networkReports: (params: { after?: string; limit?: number }) =>
    read<NetworkReportPage>("/organization/network/reports", params),

  staffAssignments: (params: { organization_id: string; after?: string; limit?: number }) =>
    read<Page<StaffAssignment>>("/organization/staff-assignments", params),

  revokeStaffAssignment: (id: string, body: { organization_id: string; intent_id: string; reason: string }) =>
    mutate<StaffAssignment>(`/organization/staff-assignments/${encodeURIComponent(id)}/revocation`, body),

  merchantBindings: (params: { organization_id?: string; after?: string; limit?: number }) =>
    read<Page<MerchantBinding>>("/organization/merchant-bindings", params),

  proposeMerchantBinding: (body: {
    organization_id: string;
    intent_id: string;
    provider_operation_id: string;
    environment: "sandbox" | "production";
    merchant_owner_ref: string;
    merchant_account_ref: string;
  }) => mutate<MerchantBinding>("/organization/merchant-bindings", body),

  approveMerchantBinding: (
    id: string,
    body: {
      organization_id: string;
      intent_id: string;
      reviewed_digest: string;
      owner_verified: boolean;
      owner_verification_ref?: string;
    },
  ) => mutate<MerchantBinding>(`/organization/merchant-bindings/${encodeURIComponent(id)}/approval`, body),

  revokeMerchantBinding: (id: string, body: { organization_id: string; intent_id: string; reason: string }) =>
    mutate<MerchantBinding>(`/organization/merchant-bindings/${encodeURIComponent(id)}/revocation`, body),
};

/** Maps a backend error to plain text; status by code, never by HTTP status alone. */
export function describeAuthorityError(error: unknown): { denied: boolean; message: string } {
  const response = (error as { response?: { status?: number; data?: { code?: string; message?: string; error?: { code?: string; message?: string } } } })?.response;
  const body = response?.data?.error ?? response?.data;
  const code = body?.code ?? "";
  if (code === "MERCHANT.BINDING.SELF_APPROVAL") return { denied: true, message: "The person who proposed a binding cannot approve it." };
  if (code === "MERCHANT.OWNER.UNVERIFIED") return { denied: false, message: "Owner verification evidence is required before approval." };
  if (code === "MERCHANT.BINDING.SUBSTITUTED") return { denied: false, message: "This binding changed after you reviewed it. Reload and review again." };
  const denied = response?.status === 403 || code.endsWith(".DENIED") || code.endsWith(".NOT_CURRENT");
  if (denied) return { denied, message: "You are not authorized for this school or operation." };
  return { denied, message: body?.message ?? "Something went wrong. Try again." };
}
