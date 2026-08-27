export type StripeSubscriptionReservationRequest = {
  invoice_id: string;
  tenant_id: string;
};

export type StripeSubscriptionReconciliationRequest = {
  tenant_id: string;
  payment_reference: string;
  from_status: "pending" | "failed";
  status: "completed" | "failed" | "cancelled";
  provider_amount: string;
  provider_currency: string;
  provider_livemode: boolean;
  provider_source: "platform";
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
  provider_currency: string;
  provider_livemode: boolean;
  provider_source: "platform" | "tenant";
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

export type StripeSubscriptionReconciliation =
  | { applied: false }
  | {
    applied: true;
    payment_status: "completed" | "failed" | "cancelled" | "refund_required";
    invoice_status: string | null;
    completed_coverage?: string;
    plan_activated?: boolean;
  };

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

function unwrap(body: unknown): unknown {
  if (!isExactRecord(body, ["success", "data"], ["meta"])) return null;
  if (
    body.success !== true || !body.data || typeof body.data !== "object" ||
    Array.isArray(body.data)
  ) return null;
  if (
    body.meta !== undefined &&
    (!isExactRecord(body.meta, ["timestamp"]) ||
      typeof body.meta.timestamp !== "string" ||
      !Number.isFinite(Date.parse(body.meta.timestamp)))
  ) {
    return null;
  }
  return body.data;
}

const SUBSCRIPTION_INVOICE_STATUSES = new Set([
  "draft",
  "pending",
  "partial",
  "paid",
  "overdue",
  "cancelled",
  "refunded",
]);

function exactNonnegativeMoney(value: unknown): value is string {
  return typeof value === "string" && /^(?:0|[1-9]\d*)\.\d{2}$/.test(value);
}

function assertStripeSubscriptionRequest(
  request: StripeSubscriptionReconciliationRequest,
): void {
  if (
    !isExactRecord(request, [
      "tenant_id",
      "payment_reference",
      "from_status",
      "status",
      "provider_amount",
      "provider_currency",
      "provider_livemode",
      "provider_source",
    ]) ||
    typeof request.tenant_id !== "string" || !request.tenant_id ||
    typeof request.payment_reference !== "string" ||
    !request.payment_reference ||
    !new Set(["pending", "failed"]).has(request.from_status) ||
    !new Set(["completed", "failed", "cancelled"]).has(request.status) ||
    !exactNonnegativeMoney(request.provider_amount) ||
    request.provider_amount === "0.00" ||
    !/^[A-Z]{3}$/.test(request.provider_currency) ||
    typeof request.provider_livemode !== "boolean" ||
    request.provider_source !== "platform"
  ) {
    throw new CanonicalStripeSettlementError(
      "Canonical Stripe reconciliation request is invalid",
      400,
    );
  }
}

function assertStripeFinancialEffectRequest(
  request: StripeFinancialEffectRequest,
): void {
  if (
    !isExactRecord(request, [
      "payment_domain",
      "payment_id",
      "tenant_id",
      "event_id",
      "effect_type",
      "effect_id",
      "original_amount",
      "refunded_amount",
      "dispute_amount",
      "provider_currency",
      "provider_livemode",
      "provider_source",
      "provider_status",
      "failure_reason",
    ]) ||
    !new Set(["fee", "subscription"]).has(request.payment_domain) ||
    typeof request.payment_id !== "string" || !request.payment_id ||
    typeof request.tenant_id !== "string" || !request.tenant_id ||
    typeof request.event_id !== "string" || !request.event_id ||
    !new Set(["refund", "refund_failure", "dispute"]).has(
      request.effect_type,
    ) ||
    typeof request.effect_id !== "string" || !request.effect_id ||
    !exactNonnegativeMoney(request.original_amount) ||
    !(request.refunded_amount === null ||
      exactNonnegativeMoney(request.refunded_amount)) ||
    !(request.dispute_amount === null ||
      exactNonnegativeMoney(request.dispute_amount)) ||
    !/^[A-Z]{3}$/.test(request.provider_currency) ||
    typeof request.provider_livemode !== "boolean" ||
    (request.payment_domain === "fee"
      ? request.provider_source !== "tenant"
      : request.provider_source !== "platform") ||
    !(request.provider_status === null ||
      (typeof request.provider_status === "string" &&
        request.provider_status.length > 0)) ||
    !(request.failure_reason === null ||
      (typeof request.failure_reason === "string" &&
        request.failure_reason.length > 0))
  ) {
    throw new CanonicalStripeSettlementError(
      "Canonical Stripe financial-effect request is invalid",
      400,
    );
  }
}

export function decodeStripeSubscriptionReconciliation(
  value: unknown,
): StripeSubscriptionReconciliation {
  if (
    !isExactRecord(value, ["applied"], [
      "payment_status",
      "invoice_status",
      "completed_coverage",
      "plan_activated",
    ])
  ) {
    throw new CanonicalStripeSettlementError(
      "Canonical Stripe reconciliation returned invalid fields",
      502,
    );
  }
  if (value.applied === false && Object.keys(value).length === 1) {
    return { applied: false };
  }
  if (
    value.applied !== true ||
    !isExactRecord(value, ["applied", "payment_status", "invoice_status"], [
      "completed_coverage",
      "plan_activated",
    ]) ||
    !new Set(["completed", "failed", "cancelled", "refund_required"]).has(
      String(value.payment_status),
    ) ||
    !(value.invoice_status === null ||
      (typeof value.invoice_status === "string" &&
        SUBSCRIPTION_INVOICE_STATUSES.has(value.invoice_status)))
  ) {
    throw new CanonicalStripeSettlementError(
      "Canonical Stripe reconciliation returned invalid state",
      502,
    );
  }

  const status = value.payment_status as
    | "completed"
    | "failed"
    | "cancelled"
    | "refund_required";
  const hasCoverage = Object.hasOwn(value, "completed_coverage");
  const hasPlan = Object.hasOwn(value, "plan_activated");
  const linkedCompletion = status === "completed" &&
    value.invoice_status !== null;
  const refundRequired = status === "refund_required";
  if (
    (hasCoverage && !exactNonnegativeMoney(value.completed_coverage)) ||
    (hasPlan && typeof value.plan_activated !== "boolean") ||
    (linkedCompletion && (!hasCoverage || !hasPlan)) ||
    (refundRequired &&
      (!hasCoverage || !hasPlan || value.plan_activated !== false)) ||
    (!linkedCompletion && !refundRequired && (hasCoverage || hasPlan))
  ) {
    throw new CanonicalStripeSettlementError(
      "Canonical Stripe reconciliation returned invalid financial state",
      502,
    );
  }
  return value as StripeSubscriptionReconciliation;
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
    reconcileSubscription: async (request) => {
      assertStripeSubscriptionRequest(request);
      return decodeStripeSubscriptionReconciliation(
        await post(PATHS.reconcile, request),
      );
    },
    applyFinancialEffect: (request) => {
      assertStripeFinancialEffectRequest(request);
      return post(PATHS.financial, request);
    },
  };
}
