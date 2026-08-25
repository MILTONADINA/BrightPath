import type {
  CanonicalMobileMoneySettlementRequest,
  MobileMoneySettlementClient,
} from "./mobile-money-settlement.ts";

const SETTLEMENT_PATH = "/internal/mobile-money/settle";

export class CanonicalMobileMoneySettlementError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "CanonicalMobileMoneySettlementError";
  }
}

export function canonicalMobileMoneySettlementUrl(backendUrl: string): string {
  const base = backendUrl.trim().replace(/\/+$/, "");
  if (!base) {
    throw new CanonicalMobileMoneySettlementError(
      "Canonical mobile-money settlement is not configured",
      503,
    );
  }
  return base.endsWith("/api/v1")
    ? `${base}${SETTLEMENT_PATH}`
    : `${base}/api/v1${SETTLEMENT_PATH}`;
}

function responseState(body: unknown): "settled" | "unchanged" | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  const payload = record.data && typeof record.data === "object" &&
      !Array.isArray(record.data)
    ? record.data as Record<string, unknown>
    : record;
  return payload.state === "settled" || payload.state === "unchanged"
    ? payload.state
    : null;
}

/**
 * Existing Edge→Nest machine transport: BACKEND_URL plus the service-role
 * bearer already provisioned to both runtimes. The database payment-row lock is
 * the idempotency arbiter, so no separate HTTP reservation can become
 * indeterminate after a lost response.
 */
export function createCanonicalMobileMoneySettlementClient(input: {
  backendUrl: string;
  serviceRoleKey: string;
  fetcher?: typeof fetch;
  signal?: AbortSignal;
}): MobileMoneySettlementClient {
  return {
    async settleMobileMoney(request: CanonicalMobileMoneySettlementRequest) {
      let url: string;
      try {
        url = canonicalMobileMoneySettlementUrl(input.backendUrl);
      } catch (error) {
        return { data: null, error };
      }
      if (!input.serviceRoleKey) {
        return {
          data: null,
          error: new CanonicalMobileMoneySettlementError(
            "Canonical mobile-money machine credential is not configured",
            503,
          ),
        };
      }

      let response: Response;
      try {
        response = await (input.fetcher ?? fetch)(url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${input.serviceRoleKey}`,
            "Content-Type": "application/json",
            "X-BrightPath-Surface": "edge-payment-webhook",
          },
          body: JSON.stringify(request),
          signal: input.signal ?? AbortSignal.timeout(20_000),
        });
      } catch {
        return {
          data: null,
          error: new CanonicalMobileMoneySettlementError(
            "Canonical mobile-money settlement service unavailable",
            502,
          ),
        };
      }

      if (!response.ok) {
        return {
          data: null,
          error: new CanonicalMobileMoneySettlementError(
            `Canonical mobile-money settlement failed (${response.status})`,
            response.status,
          ),
        };
      }

      let body: unknown;
      try {
        body = await response.json();
      } catch {
        body = null;
      }
      const state = responseState(body);
      if (!state) {
        return {
          data: null,
          error: new CanonicalMobileMoneySettlementError(
            "Canonical mobile-money settlement returned an invalid response",
            502,
          ),
        };
      }
      return { data: state, error: null };
    },
  };
}
