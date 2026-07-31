export type VerifyOtpIntegrityCode =
  | "rate_limit_unavailable"
  | "otp_lookup_unavailable"
  | "attempt_persistence_failed"
  | "otp_consume_failed";

export interface SupabaseErrorLike {
  message?: string;
}

export class VerifyOtpIntegrityError extends Error {
  constructor(
    readonly code: VerifyOtpIntegrityCode,
    message: string,
  ) {
    super(message);
    this.name = "VerifyOtpIntegrityError";
  }
}

export function requireFailedAttemptCount(result: {
  count: number | null;
  error: SupabaseErrorLike | null;
}): number {
  if (result.error || result.count === null) {
    throw new VerifyOtpIntegrityError(
      "rate_limit_unavailable",
      result.error?.message ?? "OTP verify rate-limit count was unavailable",
    );
  }
  return result.count;
}

export function requireOtpLookup<T>(
  result: { data: T | null; error: SupabaseErrorLike | null },
): T | null {
  if (result.error) {
    throw new VerifyOtpIntegrityError(
      "otp_lookup_unavailable",
      result.error.message ?? "OTP lookup failed",
    );
  }
  return result.data;
}

export function requireVerifyAttemptReservation(result: {
  data: { id?: string } | null;
  error: SupabaseErrorLike | null;
}): string {
  if (result.error || !result.data?.id) {
    throw new VerifyOtpIntegrityError(
      "attempt_persistence_failed",
      result.error?.message ?? "OTP verification attempt was not reserved",
    );
  }
  return result.data.id;
}

export function classifyOtpConsumption(result: {
  data: Array<{ id?: string }> | null;
  error: SupabaseErrorLike | null;
}): "consumed" | "already_consumed" {
  if (result.error) {
    throw new VerifyOtpIntegrityError(
      "otp_consume_failed",
      result.error.message ?? "OTP consume failed",
    );
  }
  return result.data?.length === 1 ? "consumed" : "already_consumed";
}

export type VerifyOtpWorkflowResult =
  | { state: "invalid"; attemptId: string }
  | {
    state: "verified";
    attemptId: string;
    successAuditRecorded: boolean;
  };

/**
 * Reserve a failed attempt before reading the OTP, then evaluate and consume it.
 *
 * The reservation is the security boundary: if its insert fails, no OTP lookup
 * or consume callback runs, so database availability cannot become a
 * distinguishable 503/200 brute-force oracle.
 */
export async function verifyOtpWithReservedAttempt<T extends { id: string }>(
  operations: {
    reserveAttempt: () => Promise<{
      data: { id?: string } | null;
      error: SupabaseErrorLike | null;
    }>;
    lookupOtp: () => Promise<{
      data: T | null;
      error: SupabaseErrorLike | null;
    }>;
    consumeOtp: (otp: T) => Promise<{
      data: Array<{ id?: string }> | null;
      error: SupabaseErrorLike | null;
    }>;
    markAttemptSuccessful: (attemptId: string) => Promise<{
      data: { id?: string } | null;
      error: SupabaseErrorLike | null;
    }>;
  },
): Promise<VerifyOtpWorkflowResult> {
  const attemptId = requireVerifyAttemptReservation(
    await operations.reserveAttempt(),
  );
  const otpRecord = requireOtpLookup(await operations.lookupOtp());

  if (!otpRecord) {
    return { state: "invalid", attemptId };
  }

  if (
    classifyOtpConsumption(await operations.consumeOtp(otpRecord)) ===
      "already_consumed"
  ) {
    return { state: "invalid", attemptId };
  }

  try {
    const successResult = await operations.markAttemptSuccessful(attemptId);
    return {
      state: "verified",
      attemptId,
      successAuditRecorded: !successResult.error &&
        successResult.data?.id === attemptId,
    };
  } catch {
    // The OTP is already consumed. Leaving the reservation as success=false is
    // fail-closed and preferable to telling the caller to retry a single-use
    // credential that can no longer succeed.
    return { state: "verified", attemptId, successAuditRecorded: false };
  }
}
