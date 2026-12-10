/**
 * Resend HTTP transport for the system-email provider port (OWNER-PROVIDER-001
 * Option A: Resend is the single email provider).
 *
 * Deliberately narrow, mirroring the local SMTP sink (email-smtp-sink.helper):
 *  - selected ONLY when EMAIL_TRANSPORT is exactly `resend`; unset, empty or
 *    any other value leaves the existing sink / non-delivery behaviour;
 *  - a release-restricted runtime refuses selection unless the exact transport
 *    is admitted by signed release authority (INV-SEC-145); the default denies;
 *  - a missing RESEND_API_KEY fails closed (null config → non-delivery);
 *  - plain fetch against the documented `POST /emails` API, no SDK;
 *  - it is reached only from SystemEmailSinkProvider, i.e. only after the
 *    system-email boundary's kill switch, budgets, CAS and recheck;
 *  - the Idempotency-Key is derived from the reserved effect id, so a retry of
 *    the same effect retains its identity (ESE-02); the durable boundary never
 *    reinitiates an unknown effect, including beyond provider dedupe retention;
 *  - every outcome is classified by email-retry.util, whose catalogued policy
 *    decides any retry (ESE-03);
 *  - the key, recipient, subject, body and provider text are never logged or
 *    returned (ESE-04 / INV-SEC-005).
 */
import { Logger } from '@nestjs/common';
import { isReleaseRestrictedRuntime } from '../../common/guards/release-admission.guard';
import { apiReplayEmailIdempotencyKey } from '../../common/api-replay/api-replay-email-provider.adapter';
import { systemEmailEndpoint } from './system-email/system-email-transport-configuration.helper';
import {
  runEmailSendWithRetry,
  type EmailSendOutcome,
} from './email-retry.util';

export const EMAIL_TRANSPORT_ENV = 'EMAIL_TRANSPORT';
export const EMAIL_TRANSPORT_RESEND = 'resend';
export const RESEND_API_KEY_ENV = 'RESEND_API_KEY';
export const RESEND_SEND_URL = 'https://api.resend.com/emails';
/** A 429/5xx answer the catalogued policy did not re-send: safe to retry later. */
export const EMAIL_DELIVERY_RETRYABLE = 'EMAIL_DELIVERY_RETRYABLE';

const SEND_TIMEOUT_MS = 10_000;
const MAX_ID_LENGTH = 512;

type Env = Readonly<Record<string, string | undefined>>;

export interface ResendTransportConfig {
  readonly endpoint?: string;
  readonly apiKey: string;
}

export interface ResendMessage {
  readonly to: string;
  readonly from: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
}

/** True only when explicit configuration selects the Resend transport. */
export function isResendTransportSelected(env: Env = process.env): boolean {
  return env[EMAIL_TRANSPORT_ENV] === EMAIL_TRANSPORT_RESEND;
}

/** Production needs the exact transport's verified release admission, not a flag. */
export function assertResendTransportAdmitted(
  env: Env = process.env,
  productionAdmitted = false,
): void {
  if (
    isResendTransportSelected(env) &&
    isReleaseRestrictedRuntime(env) &&
    !productionAdmitted
  )
    throw new Error(
      'The sandbox Resend email transport is forbidden in a release-restricted runtime',
    );
}

/** Null unless selected in an admitted runtime with a non-empty key. */
export function resendTransportConfig(
  env: Env = process.env,
  productionAdmitted = false,
  practiceAdmitted = false,
): ResendTransportConfig | null {
  if (!isResendTransportSelected(env)) return null;
  if (isReleaseRestrictedRuntime(env) && !productionAdmitted) return null;
  const apiKey = (env[RESEND_API_KEY_ENV] ?? '').trim();
  const endpoint = systemEmailEndpoint(env, practiceAdmitted);
  return apiKey && endpoint ? { apiKey, ...(endpoint === RESEND_SEND_URL ? {} : { endpoint }) } : null;
}

/** Provider idempotency key for one reserved effect (never the raw intent). */
export function resendIdempotencyKey(effectId: string): string {
  return apiReplayEmailIdempotencyKey(effectId);
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

async function readId(response: Response): Promise<string | undefined> {
  try {
    const body: unknown = await response.json();
    const id = (body as { id?: unknown } | null)?.id;
    return typeof id === 'string' && id.length <= MAX_ID_LENGTH
      ? id
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Send one message through Resend. Never throws and never logs the message,
 * the recipient or the key: a refused or unknown outcome is data.
 */
export async function sendViaResend(
  config: ResendTransportConfig,
  message: ResendMessage,
  effectId: string,
  logger: Pick<Logger, 'warn' | 'error' | 'log'> = new Logger(
    'ResendEmailTransport',
  ),
): Promise<EmailSendOutcome> {
  const idempotencyKey = resendIdempotencyKey(effectId);
  let lastStatus: number | undefined;
  const send = async () => {
    const response = await fetch(config.endpoint ?? RESEND_SEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({
        from: message.from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    lastStatus = response.status;
    if (response.ok)
      return { data: { id: await readId(response) }, error: null };
    // Only the status crosses into classification: provider text may echo
    // the recipient, so it is never read, logged or returned.
    return {
      data: null,
      error: {
        message: `Resend HTTP ${response.status}`,
        statusCode: response.status,
      },
    };
  };
  let outcome: EmailSendOutcome;
  try {
    outcome = await runEmailSendWithRetry(send, logger);
  } catch {
    // An unclassified failure after the request may have left: never guess.
    return { success: false, error: 'EMAIL_DELIVERY_INDETERMINATE' };
  }
  // A timeout answer or idempotency conflict does not prove non-delivery.
  if (!outcome.success && (lastStatus === 408 || lastStatus === 409))
    return { success: false, error: 'EMAIL_DELIVERY_INDETERMINATE' };
  if (
    !outcome.success &&
    lastStatus !== undefined &&
    isRetryableStatus(lastStatus)
  )
    return { success: false, error: EMAIL_DELIVERY_RETRYABLE };
  return outcome;
}
