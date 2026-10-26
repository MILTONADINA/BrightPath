/**
 * CTO ruling R-M1: minimum MPESA_WEBHOOK_SECRET length (characters).
 *
 * One definition shared by the webhook (which answers 503 below the floor)
 * and the initiator (which refuses to register a callback URL carrying a
 * secret the webhook would then reject on every delivery).
 */
export const MIN_WEBHOOK_SECRET_LENGTH = 32;

/**
 * The backend initiator (`resolveMpesaSubscriptionProviderConfig`) trims
 * MPESA_WEBHOOK_SECRET before measuring the floor and before building the
 * callback URL. Every edge reader must therefore use the SAME trimmed value,
 * for both the floor and the comparison, or a whitespace-padded secret would
 * pass the floor yet never match the URL it produced (every callback 403).
 */
export function normalizeWebhookSecret(
  secret: string | undefined | null,
): string | undefined {
  return typeof secret === "string" ? secret.trim() : undefined;
}

export function meetsWebhookSecretFloor(
  secret: string | undefined | null,
): secret is string {
  return typeof secret === "string" &&
    secret.trim().length >= MIN_WEBHOOK_SECRET_LENGTH;
}
