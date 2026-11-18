import { backendApi } from "@/lib/api/backendApi";

/**
 * Audit search client (feature 15, FR-002 / US-15.1). Backend only: the
 * portal reads GET /audit/events (DurableProcessAuditEventsQueryDto ->
 * DurableProcessAuditEventsPageDto) and never touches Supabase. The response
 * carries metadata only; no payload body is requested or rendered.
 */
export interface DurableAuditFact {
  audit_event_id: string;
  tenant_id: string;
  organization_id: string | null;
  sequence: string;
  fact_class: string;
  catalogue_operation_id: string;
  intent_id: string | null;
  outcome_version: number;
  principal_type: string;
  principal_id: string | null;
  decision: "ALLOWED" | "DENIED" | string;
  reason_category: string;
  purpose: string | null;
  policy_version: string | null;
  target_ref: string | null;
  corrects_id: string | null;
  occurred_at: string;
}

/**
 * A completeness gap declared by the backend. The current backend DTO
 * (DurableProcessAuditEventsMetaDto) does not declare one yet, so the field is
 * optional and absent today; the portal shows "partial results" only when the
 * backend explicitly declares it (open question recorded for the integrator).
 */
export interface DurableAuditCompletenessGap {
  reason: string | null;
}

export interface DurableAuditPageMeta {
  limit: number;
  has_more: boolean;
  next_cursor: string | null;
  completeness_gap?: DurableAuditCompletenessGap | null;
}

export interface DurableAuditPage {
  data: DurableAuditFact[];
  meta: DurableAuditPageMeta;
}

export interface DurableAuditFilters {
  /** Date-only (YYYY-MM-DD) inclusive start, from a date input. */
  fromDate: string;
  /** Date-only (YYYY-MM-DD) inclusive end, from a date input. */
  toDate: string;
  operationId: string;
  principalId: string;
  organizationId: string;
  tenantId: string;
}

export const EMPTY_AUDIT_FILTERS: DurableAuditFilters = {
  fromDate: "",
  toDate: "",
  operationId: "",
  principalId: "",
  organizationId: "",
  tenantId: "",
};

/** Spec: results table is paginated at 25 per page (backend max 100). */
export const AUDIT_PAGE_SIZE = 25;
export const AUDIT_TEXT_MAX = 128;
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Start of the given UTC day, ISO 8601 (backend `from` is inclusive). */
export function dayStartIso(date: string): string | undefined {
  if (!DATE_PATTERN.test(date)) return undefined;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

/** Start of the day after the given UTC day (backend `to` is exclusive). */
export function dayAfterIso(date: string): string | undefined {
  const start = dayStartIso(date);
  if (!start) return undefined;
  const next = new Date(start);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString();
}

/** Returns a user-facing validation message, or null when filters are valid. */
export function validateAuditFilters(filters: DurableAuditFilters): string | null {
  if (filters.fromDate && !dayStartIso(filters.fromDate)) return "Enter a valid start date.";
  if (filters.toDate && !dayStartIso(filters.toDate)) return "Enter a valid end date.";
  if (filters.fromDate && filters.toDate && filters.fromDate > filters.toDate) {
    return "The start date must be on or before the end date.";
  }
  if (filters.operationId.length > AUDIT_TEXT_MAX) return "The operation is too long.";
  if (filters.principalId.length > AUDIT_TEXT_MAX) return "The principal is too long.";
  if (filters.organizationId && !UUID_PATTERN.test(filters.organizationId)) {
    return "The school id must be a UUID.";
  }
  if (filters.tenantId && !UUID_PATTERN.test(filters.tenantId)) {
    return "The tenant id must be a UUID.";
  }
  return null;
}

/** Build the exact DurableProcessAuditEventsQueryDto params (no unknown keys). */
export function buildAuditQueryParams(
  filters: DurableAuditFilters,
  cursor: string | null,
): Record<string, string | number> {
  const params: Record<string, string | number> = { limit: AUDIT_PAGE_SIZE };
  const from = filters.fromDate ? dayStartIso(filters.fromDate) : undefined;
  const to = filters.toDate ? dayAfterIso(filters.toDate) : undefined;
  if (from) params.from = from;
  if (to) params.to = to;
  if (filters.operationId.trim()) params.catalogue_operation_id = filters.operationId.trim();
  if (filters.principalId.trim()) params.principal_id = filters.principalId.trim();
  if (filters.organizationId.trim()) params.organization_id = filters.organizationId.trim();
  if (filters.tenantId.trim()) params.tenant_id = filters.tenantId.trim();
  if (cursor) params.cursor = cursor;
  return params;
}

function unwrap<T>(body: unknown): T {
  if (body && typeof body === "object" && "data" in body && "success" in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

export async function fetchAuditEvents(
  filters: DurableAuditFilters,
  cursor: string | null,
): Promise<DurableAuditPage> {
  const { data } = await backendApi.get("/audit/events", {
    params: buildAuditQueryParams(filters, cursor),
  });
  const page = unwrap<DurableAuditPage>(data);
  return {
    data: Array.isArray(page?.data) ? page.data : [],
    meta: {
      limit: page?.meta?.limit ?? AUDIT_PAGE_SIZE,
      has_more: page?.meta?.has_more === true,
      next_cursor: page?.meta?.next_cursor ?? null,
      completeness_gap: page?.meta?.completeness_gap ?? null,
    },
  };
}

/** Map a backend error envelope to a stable code (never by HTTP status alone). */
export function auditErrorCode(error: unknown): string | null {
  const response = (error as { response?: { data?: unknown } })?.response;
  const body = response?.data as
    | { code?: unknown; error?: { code?: unknown } }
    | undefined;
  const code = body?.error?.code ?? body?.code;
  return typeof code === "string" ? code : null;
}
