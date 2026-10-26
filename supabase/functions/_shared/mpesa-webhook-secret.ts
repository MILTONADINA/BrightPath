/**
 * CTO ruling R-M1: minimum MPESA_WEBHOOK_SECRET length (characters).
 *
 * One definition shared by the webhook (which answers 503 below the floor)
 * and the initiator (which refuses to register a callback URL carrying a
 * secret the webhook would then reject on every delivery).
 */
export const MIN_WEBHOOK_SECRET_LENGTH = 32;

export function meetsWebhookSecretFloor(
  secret: string | undefined | null,
): secret is string {
  return typeof secret === "string" &&
    secret.length >= MIN_WEBHOOK_SECRET_LENGTH;
}
