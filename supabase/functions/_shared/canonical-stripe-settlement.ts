export type StripeSubscriptionReservationRequest = {
  invoice_id: string;
  tenant_id: string;
};

export type StripeSubscriptionReconciliationRequest = {
  tenant_id: string;
  payment_reference: string;
  from_status: "pending" | "failed";
  status: "completed" | "failed" | "cancelled";
};

export type StripeFinancialEffectRequest = {
  payment_domain: "fee" | "subscription";
  payment_id: string;
  tenant_id: string;
  event_id: string;
  effect_type: "refund" | "refund_failure" | "dispute";
  effect_id: string;
  original_amount: string;
  refunded_amount: string | null;
  dispute_amount: string | null;
  provider_status: string | null;
  failure_reason?: string | null;
};

export interface CanonicalStripeSettlementClient {
  reserveSubscription(
    request: StripeSubscriptionReservationRequest,
  ): Promise<unknown>;
  reconcileSubscription(
    request: StripeSubscriptionReconciliationRequest,
  ): Promise<unknown>;
  applyFinancialEffect(request: StripeFinancialEffectRequest): Promise<unknown>;
}

const PATHS = {
  reserve: "/internal/stripe/reserve-subscription",
  reconcile: "/internal/stripe/reconcile-subscription",
  financial: "/internal/stripe/apply-financial-effect",
} as const;

export class CanonicalStripeSettlementError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "CanonicalStripeSettlementError";
  }
}

export function canonicalStripeSettlementUrl(
  backendUrl: string,
  path: string,
): string {
  const base = backendUrl.trim().replace(/\/+$/, "");
  if (!base) {
    throw new CanonicalStripeSettlementError(
      "Canonical Stripe settlement is not configured",
      503,
    );
  }
  return base.endsWith("/api/v1") ? `${base}${path}` : `${base}/api/v1${path}`;
}

function unwrap(body: unknown): unknown {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  return record.data && typeof record.data === "object" &&
      !Array.isArray(record.data)
    ? record.data
    : record;
}

/** Fail-closed Edge-to-Nest service-role transport for one database tx. */
export function createCanonicalStripeSettlementClient(input: {
  backendUrl: string;
  serviceRoleKey: string;
  fetcher?: typeof fetch;
  signal?: AbortSignal;
}): CanonicalStripeSettlementClient {
  const post = async (path: string, request: unknown): Promise<unknown> => {
    const url = canonicalStripeSettlementUrl(input.backendUrl, path);
    if (!input.serviceRoleKey) {
      throw new CanonicalStripeSettlementError(
        "Canonical Stripe machine credential is not configured",
        503,
      );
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
      throw new CanonicalStripeSettlementError(
        "Canonical Stripe settlement service unavailable",
        502,
      );
    }
    if (!response.ok) {
      throw new CanonicalStripeSettlementError(
        `Canonical Stripe settlement failed (${response.status})`,
        response.status,
      );
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    const payload = unwrap(body);
    if (!payload) {
      throw new CanonicalStripeSettlementError(
        "Canonical Stripe settlement returned an invalid response",
        502,
      );
    }
    return payload;
  };

  return {
    reserveSubscription: (request) => post(PATHS.reserve, request),
    reconcileSubscription: (request) => post(PATHS.reconcile, request),
    applyFinancialEffect: (request) => post(PATHS.financial, request),
  };
}
