interface FunctionInvokeResult {
  data?: unknown;
  error?: unknown;
}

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

/** A send-email invocation counts only when the child function confirms it. */
export function emailDeliveryFailure(
  result: FunctionInvokeResult | null | undefined,
): string | null {
  if (!result) return "send-email returned no delivery result";
  if (result.error) {
    return message(result.error) ?? "send-email invocation failed";
  }
  if (!result.data || typeof result.data !== "object") {
    return "send-email returned no delivery confirmation";
  }
  const payload = result.data as { success?: unknown; error?: unknown };
  if (payload.success !== true) {
    return message(payload.error) ?? "send-email did not confirm delivery";
  }
  return null;
}

/** Give every email in a batch its own stable downstream delivery identity. */
export function notificationEmailIdempotencyKey(
  replayKey: string,
  index: number,
): string {
  return `${replayKey}:email:${index}`;
}
