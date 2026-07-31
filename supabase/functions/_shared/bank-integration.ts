export type BankIntegrationOperation = "connection" | "sync";

/**
 * BrightPath has no implemented bank-provider connector yet. Keep this
 * contract explicit and fail closed rather than persisting simulated accounts
 * or provider-success state that downstream finance workflows would trust.
 */
export function bankIntegrationUnavailable(
  operation: BankIntegrationOperation,
): { status: 501; payload: Record<string, unknown> } {
  return {
    status: 501,
    payload: {
      success: false,
      error: `Bank ${operation} is not implemented`,
      code: "BANK_INTEGRATION_NOT_IMPLEMENTED",
    },
  };
}
