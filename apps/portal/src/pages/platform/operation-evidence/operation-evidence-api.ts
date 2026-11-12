/**
 * Feature 55 US-55.3 / US-55.4 - reviewer read of GET /audit/operation-evidence
 * (ApiProviderObservabilityEvidencePageDto). Verdicts come only from the
 * backend's deterministic evaluator; this module never computes or upgrades
 * one. Backend API only.
 */
import { backendApi } from "@/lib/api/backend-api-client";

export const PAGE_SIZES = [25, 50, 100] as const;
export const MAX_PAGE_SIZE = 100;

export const CHAIN_LINKS = [
  "requirement",
  "acceptance",
  "decision",
  "implementation",
  "evidence",
  "signal",
  "recovery",
] as const;

export type LinkStatus = "present" | "missing" | "stale";

export interface OperationVerdict {
  operation_id: string;
  acceptance: "accepted" | "incomplete";
  completion: "complete" | "incomplete";
  links: Record<string, LinkStatus>;
  evidence: Record<string, LinkStatus>;
  reasons: string[];
}

export interface EvidencePage {
  data: OperationVerdict[];
  next_cursor: string | null;
  artifact_bound: boolean;
  activates: false;
}

export async function fetchEvidencePage(
  limit: number,
  after: string | null,
): Promise<EvidencePage> {
  const { data } = await backendApi.get<EvidencePage>(
    "/audit/operation-evidence",
    {
      params: {
        limit: Math.min(Math.max(limit, 1), MAX_PAGE_SIZE),
        ...(after ? { after } : {}),
      },
    },
  );
  return data;
}

/** Text label for a link status: never colour alone. */
export const STATUS_LABEL: Record<LinkStatus, string> = {
  present: "Present",
  missing: "Missing",
  stale: "Stale",
};

const LINK_LABEL: Record<string, string> = {
  requirement: "requirement",
  acceptance: "acceptance criterion",
  decision: "architecture decision",
  implementation: "implementation",
  evidence: "independent evidence",
  signal: "production signal",
  recovery: "recovery control",
};

/** Human wording for one evaluator reason code (unknown codes shown as-is). */
export function describeReason(reason: string): string {
  if (reason === "artifact_binding_missing")
    return "No current artifact binding (tree hash and catalogue digest)";
  if (reason === "link_bound_exceeded")
    return "More evidence links than the bound allows";
  const match = /^(chain|evidence)_(missing|stale):(.+)$/.exec(reason);
  if (!match) return reason;
  const [, scope, status, kind] = match;
  const subject =
    scope === "chain"
      ? (LINK_LABEL[kind] ?? kind)
      : `${kind.replace(/_/g, " ")} evidence`;
  return status === "missing"
    ? `Missing ${subject}`
    : `Stale ${subject} (bound to another artifact)`;
}

export type SortKey = "operation_id" | "acceptance" | "completion";
export type SortDirection = "asc" | "desc";

export function sortVerdicts(
  rows: readonly OperationVerdict[],
  key: SortKey,
  direction: SortDirection,
): OperationVerdict[] {
  const factor = direction === "asc" ? 1 : -1;
  return [...rows].sort(
    (a, b) =>
      factor * a[key].localeCompare(b[key]) ||
      a.operation_id.localeCompare(b.operation_id),
  );
}

type ErrorLike = {
  response?: { status?: number; data?: { error?: { code?: unknown } } };
};

export type EvidenceFailure =
  | "offline"
  | "denied"
  | "rate_limited"
  | "disabled"
  | "error";

export function classifyEvidenceFailure(
  error: unknown,
  online: boolean = typeof navigator === "undefined" ? true : navigator.onLine,
): EvidenceFailure {
  const response = (error as ErrorLike | null)?.response;
  if (!response) return online ? "error" : "offline";
  const code = response.data?.error?.code;
  if (code === "OPERATION.NOT_PERMITTED" || response.status === 403)
    return "denied";
  if (code === "ABUSE.BUDGET.EXCEEDED" || response.status === 429)
    return "rate_limited";
  if (code === "RELEASE.OPERATION.DISABLED") return "disabled";
  return "error";
}
