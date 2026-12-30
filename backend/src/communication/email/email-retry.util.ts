import type { AttemptOutcome } from '../../common/graph-security-operations-incidents-policy-helper';
import {
  decideOperationRetry,
  resolveOperationRetryPolicy,
} from '../../common/resilience/operation-retry-policy.helper';
import { fullJitterMs, type JitterRandom } from '../../queues/job-backoff';

/**
 * Failure classification + backoff helpers for email sends.
 *
 * Feature 81 FR-001: whether a failed send is retried is NOT decided here. The
 * attempt outcome is classified and the decision is taken by classifyRetry
 * through the operation retry catalogue (`communication.email.send`, a
 * NON_IDEMPOTENT_EXTERNAL effect). A send that provably never left BrightPath
 * may be retried; a timeout after which the provider may have accepted the
 * message becomes INDETERMINATE and is never re-sent; a provider error answer
 * is not repeated; a permanent failure fails on the first attempt.
 */

export const EMAIL_SEND_OPERATION_ID = 'communication.email.send';

/** Declared attempt ceiling, read from the catalogue (0 when undeclared). */
export const EMAIL_SEND_MAX_ATTEMPTS =
  resolveOperationRetryPolicy(EMAIL_SEND_OPERATION_ID)?.maxAttempts ?? 0;

/** Connection failures that prove the request never reached the provider. */
const BEFORE_SEND_CODES = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN']);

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

/**
 * Exponential backoff ceiling (200ms, 400ms, …) with full jitter (SCALE-4,
 * INV-SCALE-003): the delay is drawn uniformly below the ceiling so sends that
 * failed together do not retry together.
 */
export function emailBackoffDelayMs(
  attempt: number,
  random: JitterRandom = Math.random,
): number {
  return fullJitterMs(200 * Math.pow(2, attempt - 1), random);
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

function errorCodeOf(err: unknown): string | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const e = err as { code?: unknown; cause?: { code?: unknown } };
  if (typeof e.code === 'string') return e.code;
  return typeof e.cause?.code === 'string' ? e.cause.code : undefined;
}

/**
 * Classify a thrown send failure. null = permanent (rethrown as before).
 * A thrown failure that is not provably pre-send and carries no provider
 * answer (status code or rate-limit text) is a TIMEOUT: the provider MAY have
 * accepted the message.
 */
export function classifyThrownEmailError(err: unknown): AttemptOutcome | null {
  const code = errorCodeOf(err);
  if (code !== undefined && BEFORE_SEND_CODES.has(code)) {
    return 'REJECTED_BEFORE_SEND';
  }
  if (!isTransientEmailError(err)) return null;
  if (extractStatusCode(err) !== undefined) return 'TRANSIENT_ERROR';
  const message = (
    err instanceof Error
      ? err.message
      : String((err as { message?: unknown })?.message ?? err)
  ).toLowerCase();
  if (
    message.includes('rate limit') ||
    message.includes('rate_limit') ||
    message.includes('too many requests')
  ) {
    return 'TRANSIENT_ERROR';
  }
  return 'TIMEOUT';
}

const FAILED: EmailSendOutcome = {
  success: false,
  error: 'EMAIL_DELIVERY_FAILED',
};

/**
 * Invoke `send` and let the catalogued policy decide every retry. The same
 * provider idempotency key is reused by the caller across attempts.
 */
export async function runEmailSendWithRetry(
  send: () => Promise<ProviderSendResult>,
  logger: RetryLogger,
): Promise<EmailSendOutcome> {
  for (let attempt = 1; ; attempt += 1) {
    let outcome: AttemptOutcome;
    try {
      const { data, error } = await send();
      if (error) {
        if (!isTransientEmailError(error)) {
          logger.error('Resend rejected email delivery');
          return { ...FAILED };
        }
        outcome = 'TRANSIENT_ERROR';
      } else {
        const messageId = data?.id?.trim();
        if (!messageId) {
          logger.error(
            'Resend returned no error but did not acknowledge delivery with a message id',
          );
          return { success: false, error: 'EMAIL_PROVIDER_MISSING_MESSAGE_ID' };
        }
        logger.log('Email provider accepted delivery');
        return { success: true, messageId };
      }
    } catch (err) {
      const thrown = classifyThrownEmailError(err);
      if (thrown === null) throw err;
      outcome = thrown;
    }

    const decision = decideOperationRetry(
      EMAIL_SEND_OPERATION_ID,
      attempt,
      outcome,
    );
    if (decision.decision === 'RETRY') {
      logger.warn(
        `Email send never reached the provider (attempt ${attempt}/${EMAIL_SEND_MAX_ATTEMPTS}); retrying`,
      );
      await sleep(emailBackoffDelayMs(attempt));
      continue;
    }
    if (decision.decision === 'MARK_INDETERMINATE') {
      logger.error(
        'Email delivery is INDETERMINATE: the provider may have accepted it; reconcile by the original idempotency key, never re-send',
      );
      return { success: false, error: 'EMAIL_DELIVERY_INDETERMINATE' };
    }
    logger.error(`Email delivery not retried (${decision.reason})`);
    return { ...FAILED };
  }
}
