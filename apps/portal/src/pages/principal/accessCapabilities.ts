/**
 * FEATURE-30 portal helpers. The portal never decides authority: every visible
 * action comes from the server's capability decision, and a role label or
 * rank is never consulted here (CLAUDE.md rule 10).
 */
import { backendApi } from "@/lib/api/backendApi";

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
  const parts = operationId.split(".");
  return parts.slice(1).join(" ").replace(/_/g, " ");
}
