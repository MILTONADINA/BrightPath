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

function isExactRecord(
  value: unknown,
  requiredKeys: readonly string[],
  optionalKeys: readonly string[] = [],
): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const keys = Object.keys(value);
  return requiredKeys.every((key) => keys.includes(key)) &&
    keys.every((key) =>
      requiredKeys.includes(key) || optionalKeys.includes(key)
    );
}

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MONEY = /^(?:0|[1-9]\d{0,7})\.\d{2}$/;
const PROVIDER_REFERENCE = /^[A-Za-z0-9_-]{1,255}$/;
const RFC3339 =
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-](?:0\d|1[0-3]):[0-5]\d|[+-]14:00)$/;

function isCanonicalRequest(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const request = value as Record<string, unknown>;
  const common = [
    "kind",
    "payment_id",
    "tenant_id",
    "provider",
    "provider_amount",
    "provider_currency",
    "provider_reference",
    "processed_at",
  ];
  const provider = request.provider;
  const isMobile = provider === "mpesa" || provider === "airtel" ||
    provider === "mtn";
  const expected = request.kind === "subscription"
    ? common
    : provider === "stripe"
    ? [...common, "metadata", "provider_livemode", "provider_source"]
    : [...common, "metadata"];
  if (!isExactRecord(request, expected)) return false;
  if (request.kind !== "fee" && request.kind !== "subscription") return false;
  if (request.kind === "subscription" && !isMobile) return false;
  if (request.kind === "fee" && !isMobile && provider !== "stripe") {
    return false;
  }
  if (
    typeof request.payment_id !== "string" || !UUID.test(request.payment_id) ||
    typeof request.tenant_id !== "string" || !UUID.test(request.tenant_id) ||
    typeof request.provider_amount !== "string" ||
    !MONEY.test(request.provider_amount) ||
    request.provider_amount === "0.00" ||
    typeof request.provider_currency !== "string" ||
    !/^[A-Z]{3}$/.test(request.provider_currency) ||
    typeof request.provider_reference !== "string" ||
    !PROVIDER_REFERENCE.test(request.provider_reference) ||
    typeof request.processed_at !== "string" ||
    !RFC3339.test(request.processed_at) ||
    !Number.isFinite(Date.parse(request.processed_at))
  ) return false;
  if (request.kind === "fee") {
    if (
      !request.metadata || typeof request.metadata !== "object" ||
      Array.isArray(request.metadata)
    ) return false;
  }
  return provider !== "stripe" ||
    (request.kind === "fee" &&
      typeof request.provider_livemode === "boolean" &&
      request.provider_source === "tenant");
}

function responseState(
  body: unknown,
): "settled" | "quarantined" | "unchanged" | null {
  if (!isExactRecord(body, ["success", "data"], ["meta"])) return null;
  if (body.success !== true || !isExactRecord(body.data, ["state"])) {
    return null;
  }
  if (
    body.meta !== undefined &&
    (!isExactRecord(body.meta, ["timestamp"]) ||
      typeof body.meta.timestamp !== "string" ||
      !Number.isFinite(Date.parse(body.meta.timestamp)))
  ) {
    return null;
  }
  return body.data.state === "settled" ||
      body.data.state === "quarantined" || body.data.state === "unchanged"
    ? body.data.state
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
      if (!isCanonicalRequest(request)) {
        return {
          data: null,
          error: new CanonicalMobileMoneySettlementError(
            "Canonical mobile-money settlement request is invalid",
            502,
          ),
        };
      }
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
