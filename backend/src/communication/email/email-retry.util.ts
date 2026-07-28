/**
 * Transient-failure classification + backoff helpers for email sends.
 *
 * A transient failure (network timeout, provider 429, provider 5xx) can succeed
 * on a retry; a permanent failure (invalid recipient, NOT_CONFIGURED, validation)
 * never will, so retrying only wastes attempts and delays the caller.
 */

export const EMAIL_SEND_MAX_ATTEMPTS = 3;

/**
 * Resend `error.name` codes that map to a 429/5xx and are therefore worth a
 * retry. Permanent codes (validation_error, invalid_from_address, not_found,
 * missing_api_key, …) are deliberately excluded.
 */
const TRANSIENT_RESEND_CODES = new Set([
  'rate_limit_exceeded',
  'application_error',
  'internal_server_error',
]);

/** Pull an HTTP-ish status code off a Resend error object or thrown error. */
function extractStatusCode(err: unknown): number | undefined {
  if (err && typeof err === 'object') {
    const e = err as Record<string, unknown>;
    const candidate = e.statusCode ?? e.status;
    if (typeof candidate === 'number') return candidate;
  }
  return undefined;
}

/** Read a Resend-style error code from `error.name`. */
function extractErrorCode(err: unknown): string | undefined {
  if (err && typeof err === 'object' && 'name' in err) {
    const name = err.name;
    if (typeof name === 'string') return name;
  }
  return undefined;
}

/** True only for failures worth retrying: timeouts, 429, or 5xx. */
export function isTransientEmailError(err: unknown): boolean {
  const code = extractErrorCode(err);
  if (code !== undefined && TRANSIENT_RESEND_CODES.has(code)) {
    return true;
  }

  const status = extractStatusCode(err);
  if (status !== undefined) {
    return status === 429 || (status >= 500 && status <= 599);
  }

  const message = (
    err instanceof Error
      ? err.message
      : err && typeof err === 'object' && 'message' in err
        ? String(err.message)
        : typeof err === 'string'
          ? err
          : ''
  ).toLowerCase();

  if (!message) return false;
  return (
    message.includes('timeout') ||
    message.includes('timed out') ||
    message.includes('etimedout') ||
    message.includes('econnreset') ||
    message.includes('socket hang up') ||
    message.includes('rate limit') ||
    message.includes('rate_limit') ||
    message.includes('too many requests')
  );
}

/** Exponential backoff (200ms, 400ms, …) before the next attempt. */
export function emailBackoffDelayMs(attempt: number): number {
  return 200 * Math.pow(2, attempt - 1);
}

export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

interface RetryLogger {
  warn(message: string): void;
  error(message: string): void;
  log(message: string): void;
}

interface ProviderSendResult {
  data?: { id?: string } | null;
  error?: { message: string } | null;
}

export interface EmailSendOutcome {
  success: boolean;
  messageId?: string;
  error?: string;
}

/**
 * Invoke `send` up to EMAIL_SEND_MAX_ATTEMPTS times, retrying ONLY transient
 * provider errors (timeouts, 429, 5xx) — whether returned as an `error` object
 * or thrown — with exponential backoff. Permanent failures return/throw on the
 * first attempt so callers are not delayed by useless retries.
 */
export async function runEmailSendWithRetry(
  send: () => Promise<ProviderSendResult>,
  logger: RetryLogger,
): Promise<EmailSendOutcome> {
  let lastError = 'unknown error';

  for (let attempt = 1; attempt <= EMAIL_SEND_MAX_ATTEMPTS; attempt++) {
    try {
      const { data, error } = await send();

      if (error) {
        lastError = error.message;
        if (isTransientEmailError(error) && attempt < EMAIL_SEND_MAX_ATTEMPTS) {
          logger.warn(
            `Resend transient error (attempt ${attempt}/${EMAIL_SEND_MAX_ATTEMPTS}): ${error.message}`,
          );
          await sleep(emailBackoffDelayMs(attempt));
          continue;
        }
        logger.error(`Resend error: ${error.message}`);
        return { success: false, error: error.message };
      }

      const messageId = data?.id?.trim();
      if (!messageId) {
        lastError = 'EMAIL_PROVIDER_MISSING_MESSAGE_ID';
        logger.error(
          'Resend returned no error but did not acknowledge delivery with a message id',
        );
        return { success: false, error: lastError };
      }
      logger.log(`Email sent successfully: ${messageId}`);
      return { success: true, messageId };
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Unknown error';
      if (isTransientEmailError(err) && attempt < EMAIL_SEND_MAX_ATTEMPTS) {
        logger.warn(
          `Resend transient throw (attempt ${attempt}/${EMAIL_SEND_MAX_ATTEMPTS}): ${lastError}`,
        );
        await sleep(emailBackoffDelayMs(attempt));
        continue;
      }
      throw err;
    }
  }

  return { success: false, error: lastError };
}
