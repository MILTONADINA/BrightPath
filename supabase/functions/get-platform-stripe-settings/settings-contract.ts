export type LookupDecision = "authorized" | "denied" | "unavailable";

export function platformAdminLookupDecision(
  count: number | null,
  error: unknown,
): LookupDecision {
  if (error || count === null) return "unavailable";
  return count > 0 ? "authorized" : "denied";
}

export type StripeClientSettings =
  | {
    kind: "ready";
    settings: { publishable_key: string; currency: "usd"; enabled: boolean };
  }
  | { kind: "invalid"; error: string };

function keyMode(value: string, kind: "pk" | "sk"): "test" | "live" | null {
  const match = new RegExp(`^${kind}_(test|live)_`).exec(value);
  return match?.[1] === "test" || match?.[1] === "live" ? match[1] : null;
}

/** Required Stripe keys are one coherent, mode-consistent configuration. */
export function resolveStripeClientSettings(env: {
  STRIPE_SECRET_KEY?: string;
  STRIPE_PUBLISHABLE_KEY?: string;
}): StripeClientSettings {
  const secret = env.STRIPE_SECRET_KEY?.trim() ?? "";
  const publishable = env.STRIPE_PUBLISHABLE_KEY?.trim() ?? "";
  if (!secret && !publishable) {
    return {
      kind: "ready",
      settings: { publishable_key: "", currency: "usd", enabled: false },
    };
  }
  const secretMode = keyMode(secret, "sk");
  const publishableMode = keyMode(publishable, "pk");
  if (!secretMode || !publishableMode || secretMode !== publishableMode) {
    return {
      kind: "invalid",
      error: "Stripe configuration is incomplete or mode-inconsistent",
    };
  }
  return {
    kind: "ready",
    settings: { publishable_key: publishable, currency: "usd", enabled: true },
  };
}
