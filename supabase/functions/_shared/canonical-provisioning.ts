export type CanonicalProvisioningPath =
  | "students"
  | "students/import-row"
  | "students/provisioned-account"
  | "staff"
  | "guardians/import-link";

export interface CanonicalProvisioningContext {
  backendUrl: string;
  authorization: string;
  operationKey: string;
  fetcher?: typeof fetch;
  signal?: AbortSignal;
}

export class CanonicalProvisioningError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "CanonicalProvisioningError";
  }
}

export class CanonicalProvisioningReconciliationRequired extends Error {
  constructor(
    readonly reconciliationId: string,
    readonly stage: string,
  ) {
    super("Canonical account provisioning requires reconciliation");
    this.name = "CanonicalProvisioningReconciliationRequired";
  }
}

/** Resolve one canonical NestJS API path without accepting a blank endpoint. */
export function canonicalProvisioningUrl(
  backendUrl: string,
  path: CanonicalProvisioningPath,
): string {
  const base = backendUrl.trim().replace(/\/+$/, "");
  if (!base) {
    throw new CanonicalProvisioningError(
      "Canonical provisioning is not configured",
      503,
    );
  }
  return base.endsWith("/api/v1")
    ? `${base}/${path}`
    : `${base}/api/v1/${path}`;
}

function responseMessage(body: unknown, status: number): string {
  if (body && typeof body === "object" && !Array.isArray(body)) {
    const record = body as Record<string, unknown>;
    const candidate = record.message ?? record.error;
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
    if (
      Array.isArray(candidate) &&
      candidate.every((entry) => typeof entry === "string")
    ) {
      return candidate.join("; ");
    }
  }
  return `Canonical provisioning failed (${status})`;
}

function reconciliationResult(body: unknown): {
  reconciliationId: string;
  stage: string;
} | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  const nested = record.data && typeof record.data === "object" &&
      !Array.isArray(record.data)
    ? record.data as Record<string, unknown>
    : null;
  for (const candidate of [record, nested]) {
    if (!candidate) continue;
    const isPending =
      candidate.code === "PROVISIONING_RECONCILIATION_REQUIRED" ||
      candidate.code === "IDEMPOTENCY_OUTCOME_INDETERMINATE" ||
      candidate.provisioning_status === "pending_reconciliation";
    if (!isPending) continue;
    if (
      typeof candidate.reconciliation_id !== "string" ||
      !candidate.reconciliation_id.trim()
    ) {
      return {
        reconciliationId: "",
        stage: typeof candidate.stage === "string" && candidate.stage.trim()
          ? candidate.stage.trim()
          : "canonical_response_in_doubt",
      };
    }
    return {
      reconciliationId: candidate.reconciliation_id.trim(),
      stage: typeof candidate.stage === "string" && candidate.stage.trim()
        ? candidate.stage.trim()
        : "setup_in_doubt",
    };
  }
  return null;
}

/**
 * Invoke the backend-authoritative creation contract with the original caller's
 * bearer token. Edge functions batch and transport; NestJS owns business rules.
 */
export async function invokeCanonicalProvisioning(
  path: CanonicalProvisioningPath,
  payload: Record<string, unknown>,
  context: CanonicalProvisioningContext,
): Promise<unknown> {
  if (!context.authorization.trim()) {
    throw new CanonicalProvisioningError("Authorization is required", 401);
  }
  if (!context.operationKey.trim()) {
    throw new CanonicalProvisioningError("Idempotency-Key is required", 400);
  }

  const url = canonicalProvisioningUrl(context.backendUrl, path);
  let response: Response;
  try {
    response = await (context.fetcher ?? fetch)(
      url,
      {
        method: "POST",
        headers: {
          Authorization: context.authorization,
          "Content-Type": "application/json",
          "Idempotency-Key": context.operationKey,
          "X-BrightPath-Surface": "edge-provisioning",
        },
        body: JSON.stringify(payload),
        signal: context.signal ?? AbortSignal.timeout(20_000),
      },
    );
  } catch {
    throw new CanonicalProvisioningReconciliationRequired(
      context.operationKey,
      "canonical_response_in_doubt",
    );
  }

  let text: string;
  try {
    text = await response.text();
  } catch {
    throw new CanonicalProvisioningReconciliationRequired(
      context.operationKey,
      "canonical_response_in_doubt",
    );
  }
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      if (response.ok || response.status >= 500) {
        throw new CanonicalProvisioningReconciliationRequired(
          context.operationKey,
          "canonical_response_in_doubt",
        );
      }
      throw new CanonicalProvisioningError(
        "Canonical provisioning returned an invalid response",
        502,
      );
    }
  }
  const pending = reconciliationResult(body);
  if (pending) {
    throw new CanonicalProvisioningReconciliationRequired(
      pending.reconciliationId || context.operationKey,
      pending.stage,
    );
  }
  if (!response.ok) {
    if (response.status >= 500) {
      throw new CanonicalProvisioningReconciliationRequired(
        context.operationKey,
        "canonical_response_in_doubt",
      );
    }
    throw new CanonicalProvisioningError(
      responseMessage(body, response.status),
      response.status,
    );
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new CanonicalProvisioningReconciliationRequired(
      context.operationKey,
      "canonical_response_in_doubt",
    );
  }
  return body;
}
