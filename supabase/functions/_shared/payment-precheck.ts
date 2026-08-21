/**
 * A prerequisite billing read failed. Supabase query builders resolve with
 * `{ error }` instead of throwing, so callers must receive a retryable outage
 * rather than a fabricated authorization/not-found verdict.
 */
export function paymentPrecheckUnavailable(
  cors: Readonly<Record<string, string>>,
): Response {
  return new Response(
    JSON.stringify({
      error: "Could not verify payment details; please retry",
      code: "PAYMENT_PRECHECK_FAILED",
    }),
    {
      status: 503,
      headers: { ...cors, "Content-Type": "application/json" },
    },
  );
}
