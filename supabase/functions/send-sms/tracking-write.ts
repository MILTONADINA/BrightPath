export interface SmsTrackingWriteResult {
  data: { id?: unknown } | null;
  error: unknown;
}

/** A resolved write is successful only when PostgREST confirms the target row. */
export function smsTrackingWriteConfirmed(
  result: SmsTrackingWriteResult,
): result is { data: { id: string }; error: null } {
  return !result.error && typeof result.data?.id === "string" &&
    result.data.id.length > 0;
}
