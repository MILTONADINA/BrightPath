import type { DurableAuditFact, DurableAuditPageMeta } from "./durableAuditApi";

type ChipColor = "default" | "success" | "error";

/**
 * Presentation for the audit search screen. Every state is carried by text
 * (label + icon-free wording); colour is supplementary, never the only signal.
 */
export const AUDIT_EMPTY_COPY = "No matching audit entries";
export const AUDIT_OFFLINE_COPY = "Online required";
export const AUDIT_PARTIAL_COPY =
  "Partial results: the audit service declared that some entries in this range could not be included.";

/** Codes that mean the caller may not read audit facts here (denied state). */
const DENIED_CODES = new Set([
  "AUDIT.CAPABILITY.DENIED",
  "OPERATION.NOT_PERMITTED",
  "RELEASE.OPERATION.DISABLED",
  "RELEASE_AUTHORITY_UNAVAILABLE",
  "RELEASE.AUTHORITY.UNAVAILABLE",
]);

const ERROR_COPY: Record<string, string> = {
  "AUDIT.SEARCH.SCOPE_REQUIRED":
    "Choose a school (and, for platform operators, a tenant) before searching.",
  "AUDIT.SEARCH.CURSOR_INVALID": "This page is no longer available. Search again from the first page.",
};

const DENIED_COPY: Record<string, string> = {
  "AUDIT.CAPABILITY.DENIED":
    "You do not have access to audit search for this school. Ask your platform operator if you need it.",
  "RELEASE.OPERATION.DISABLED": "Audit search is not enabled for this release.",
  RELEASE_AUTHORITY_UNAVAILABLE: "Audit search is unavailable right now because release authority cannot be confirmed.",
  "RELEASE.AUTHORITY.UNAVAILABLE":
    "Audit search is unavailable right now because release authority cannot be confirmed.",
};

export function isAuditDenied(code: string | null): boolean {
  return code !== null && DENIED_CODES.has(code);
}

export function auditDeniedMessage(code: string | null): string {
  return (code && DENIED_COPY[code]) || "You do not have access to audit search.";
}

export function auditErrorMessage(code: string | null): string {
  return (
    (code && ERROR_COPY[code]) ||
    "Audit entries could not be loaded. Nothing was changed. Try again."
  );
}

/** "Partial results" only when the backend explicitly declares a gap. */
export function hasCompletenessGap(meta: DurableAuditPageMeta | undefined): boolean {
  return Boolean(meta?.completeness_gap);
}

export function categoryLabel(fact: DurableAuditFact): string {
  return fact.fact_class;
}

/** Scope as text; a null organization means a tenant-level fact, never "all schools". */
export function scopeLabel(fact: DurableAuditFact): string {
  return fact.organization_id ? `School ${fact.organization_id}` : "Tenant level";
}

export function purposeLabel(fact: DurableAuditFact): string {
  return fact.purpose ?? "Not recorded";
}

export function policyVersionLabel(fact: DurableAuditFact): string {
  return fact.policy_version ?? "Not recorded";
}

export function outcomePresentation(fact: DurableAuditFact): {
  label: string;
  color: ChipColor;
  detail: string;
} {
  if (fact.decision === "ALLOWED") {
    return { label: "Allowed", color: "success", detail: fact.reason_category };
  }
  if (fact.decision === "DENIED") {
    return { label: "Denied", color: "error", detail: fact.reason_category };
  }
  return { label: fact.decision, color: "default", detail: fact.reason_category };
}

export function occurredAtLabel(fact: DurableAuditFact): string {
  const parsed = new Date(fact.occurred_at);
  return Number.isNaN(parsed.getTime()) ? fact.occurred_at : parsed.toLocaleString();
}
