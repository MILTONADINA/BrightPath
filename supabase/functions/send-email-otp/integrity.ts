export type OtpSendIntegrityCode =
  | "rate_limit_unavailable"
  | "otp_persistence_failed";

export interface SupabaseErrorLike {
  message?: string;
}

export class OtpSendIntegrityError extends Error {
  constructor(
    readonly code: OtpSendIntegrityCode,
    message: string,
  ) {
    super(message);
    this.name = "OtpSendIntegrityError";
  }
}

export function requireRateLimitCount(result: {
  count: number | null;
  error: SupabaseErrorLike | null;
}): number {
  if (result.error || result.count === null) {
    throw new OtpSendIntegrityError(
      "rate_limit_unavailable",
      result.error?.message ?? "OTP rate-limit count was unavailable",
    );
  }
  return result.count;
}

export function requirePersistedOtp(
  result: {
    data: { id?: string } | null;
    error: SupabaseErrorLike | null;
  },
): string {
  if (result.error || !result.data?.id) {
    throw new OtpSendIntegrityError(
      "otp_persistence_failed",
      result.error?.message ?? "OTP insert returned no row",
    );
  }
  return result.data.id;
}

export async function cleanupUndeliveredOtp(
  remove: () => Promise<{
    data: Array<{ id?: string }> | null;
    error: SupabaseErrorLike | null;
  }>,
): Promise<boolean> {
  const result = await remove();
  return !result.error && result.data?.length === 1;
}
