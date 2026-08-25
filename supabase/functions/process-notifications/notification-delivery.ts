interface FunctionInvokeResult {
  data?: unknown;
  error?: unknown;
}

export type EmailDeliveryOutcome =
  | { kind: "ok"; detail: null }
  | { kind: "retryable"; detail: string }
  | { kind: "in_doubt"; detail: string };

function message(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (value && typeof value === "object") {
    const candidate = (value as { message?: unknown }).message;
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }
  return null;
}

async function responseReportsInDoubt(error: unknown): Promise<boolean> {
  if (!error || typeof error !== "object" || !("context" in error)) {
    return false;
  }
  const context = (error as { context?: unknown }).context;
  if (!(context instanceof Response)) return false;
  try {
    const payload = await context.clone().json();
    return Boolean(
      payload && typeof payload === "object" &&
        (payload as { in_doubt?: unknown }).in_doubt === true,
    );
  } catch {
    return false;
  }
}

/** A send-email invocation counts only when the child function confirms it. */
export async function emailDeliveryOutcome(
  result: FunctionInvokeResult | null | undefined,
): Promise<EmailDeliveryOutcome> {
  if (!result) {
    return {
      kind: "retryable",
      detail: "send-email returned no delivery result",
    };
  }
  if (
    (result.data && typeof result.data === "object" &&
      (result.data as { in_doubt?: unknown }).in_doubt === true) ||
    await responseReportsInDoubt(result.error)
  ) {
    return {
      kind: "in_doubt",
      detail: "send-email delivery outcome is unresolved",
    };
  }
  if (result.error) {
    return {
      kind: "retryable",
      detail: message(result.error) ?? "send-email invocation failed",
    };
  }
  if (!result.data || typeof result.data !== "object") {
    return {
      kind: "retryable",
      detail: "send-email returned no delivery confirmation",
    };
  }
  const payload = result.data as { success?: unknown; error?: unknown };
  if (payload.success !== true) {
    return {
      kind: "retryable",
      detail: message(payload.error) ?? "send-email did not confirm delivery",
    };
  }
  return { kind: "ok", detail: null };
}

/** Give every email in a batch its own stable downstream delivery identity. */
export function notificationEmailIdempotencyKey(
  replayKey: string,
  index: number,
): string {
  return `${replayKey}:email:${index}`;
}
