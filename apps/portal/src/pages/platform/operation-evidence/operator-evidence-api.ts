/**
 * Feature 55 US-55.5: the operator's catalogue, records and record routes.
 * Only a SHA-256 digest and a kind are ever sent; a result file stays on the
 * device.
 */
import { backendApi } from "@/lib/api/backend-api-client";
import type { LinkStatus } from "./operation-evidence-api";

export const LINK_KINDS = [
  "requirement",
  "acceptance",
  "decision",
  "implementation",
  "evidence",
  "signal",
  "recovery",
] as const;

export const EVIDENCE_KINDS = [
  "contract_test",
  "dto_test",
  "authorization_mutation",
  "tenant_mutation",
  "idempotency",
  "concurrency",
  "client_generation",
  "production_build",
  "smoke",
] as const;

export interface CataloguePage {
  data: string[];
  next_cursor: string | null;
}

export interface EvidenceRecord {
  id: string;
  link_kind: string;
  evidence_kind: string | null;
  result_digest: string;
  recorded_at: string;
  current_build: boolean;
}

export interface OperationRecords {
  operation_id: string;
  build_identified: boolean;
  verdict: {
    links: Record<string, LinkStatus>;
    evidence: Record<string, LinkStatus>;
  };
  records: EvidenceRecord[];
}

export interface RecordBody {
  intent_id: string;
  operation_id: string;
  link_kind: string;
  evidence_kind?: string;
  result_digest: string;
  supersedes_id?: string;
}

export async function fetchCatalogue(after: string | null): Promise<CataloguePage> {
  const { data } = await backendApi.get<CataloguePage>("/audit/operation-evidence/catalogue", {
    params: { limit: 100, ...(after ? { after } : {}) },
  });
  return data;
}

export async function fetchRecords(operationId: string): Promise<OperationRecords> {
  const { data } = await backendApi.get<OperationRecords>("/audit/operation-evidence/records", {
    params: { operation_id: operationId },
  });
  return data;
}

export async function fileDigest(file: Blob): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

const REFUSALS: Record<string, string> = {
  OPERATION_EVIDENCE_BUILD_UNIDENTIFIED:
    "The running build names no commit, so nothing can be recorded.",
  OPERATION_EVIDENCE_STALE_OR_REUSED:
    "Another record is current for this kind. Reload the operation and try again.",
  "PROFILE.CAPABILITY.NOT_GRANTED": "Your account no longer holds this duty.",
};

/** A coded refusal in plain words; null means the outcome is unknown. */
export function refusalText(error: unknown): string | null {
  const response = (error as { response?: { status?: number; data?: { error?: { code?: string } } } })
    ?.response;
  const status = response?.status;
  if (!status || status >= 500 && response?.data?.error?.code !== "OPERATION_EVIDENCE_BUILD_UNIDENTIFIED")
    return null;
  if (status === 408 || status === 429) return null;
  return REFUSALS[response?.data?.error?.code ?? ""] ?? "The record was refused.";
}
