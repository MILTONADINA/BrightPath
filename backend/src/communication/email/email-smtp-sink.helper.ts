/**
 * Local-only SMTP sink for the backend's single transactional-email operation
 * (LB-17). The self-hosted local staging stack runs a Mailpit catcher so a
 * recorded proof can read a message that was really delivered: a recovery link
 * exists nowhere else, because only its digest is stored.
 *
 * Deliberately narrow, following the invitation-capture precedent:
 *  - MAIL_SINK_ENABLED must be exactly `true`; unset, empty or any other value
 *    leaves the sink off and the existing dev/test simulation in place;
 *  - a release-restricted runtime refuses to boot with it enabled (INV-SEC-057),
 *    and smtpSinkConfig() returns null there so no send path can reach it;
 *  - it reuses the mail settings that already exist (SMTP_HOST, SMTP_PORT,
 *    SMTP_USER, SMTP_PASS) — no new provider and no new credential;
 *  - it is reached only from EmailSenderService's explicit development/test
 *    branch, so a production send never touches it;
 *  - no recipient, subject or body is ever logged here.
 */
import * as nodemailer from 'nodemailer';
import { isReleaseRestrictedRuntime } from '../../common/guards/release-admission.guard';
import type { EmailOptions } from './email.service';

export const MAIL_SINK_ENABLED_ENV = 'MAIL_SINK_ENABLED';

const HOSTNAME =
  /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/i;
const SEND_TIMEOUT_MS = 10_000;

export interface SmtpSinkConfig {
  readonly host: string;
  readonly port: number;
  readonly secure: boolean;
  readonly user?: string;
  readonly pass?: string;
}

/** Boot guard: a release-restricted runtime may never enable the local sink. */
export function assertMailSinkAdmitted(
  env: Readonly<Record<string, string | undefined>> = process.env,
): void {
  if (env[MAIL_SINK_ENABLED_ENV] === 'true' && isReleaseRestrictedRuntime(env))
    throw new Error(
      'The local mail sink is forbidden in a release-restricted runtime',
    );
}

/** Null unless the sink is explicitly enabled in an admitted runtime. */
export function smtpSinkConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
): SmtpSinkConfig | null {
  if (env[MAIL_SINK_ENABLED_ENV] !== 'true') return null;
  if (isReleaseRestrictedRuntime(env)) return null;
  const host = (env.SMTP_HOST ?? '').trim();
  const port = Number(env.SMTP_PORT ?? '');
  if (host.length > 253 || !HOSTNAME.test(host)) return null;
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) return null;
  const user = (env.SMTP_USER ?? '').trim();
  const pass = env.SMTP_PASS ?? '';
  // Submission to the local catcher is unauthenticated; only a configured user
  // is presented, so a stray SMTP_PASS alone never becomes an auth attempt.
  return { host, port, secure: port === 465, ...(user ? { user, pass } : {}) };
}

/** Deliver one message to the local catcher. Throws; never logs the message. */
export async function deliverToSmtpSink(
  config: SmtpSinkConfig,
  message: EmailOptions,
  /** Provider idempotency key, sent as the Message-ID so one effect has one identity. */
  messageId?: string,
): Promise<{ messageId?: string }> {
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    ...(config.user
      ? { auth: { user: config.user, pass: config.pass ?? '' } }
      : {}),
    connectionTimeout: SEND_TIMEOUT_MS,
    greetingTimeout: SEND_TIMEOUT_MS,
    socketTimeout: SEND_TIMEOUT_MS,
  });
  try {
    const info = await transport.sendMail({
      from: message.from,
      to: message.to,
      cc: message.cc,
      bcc: message.bcc,
      replyTo: message.replyTo,
      subject: message.subject,
      text: message.text,
      html: message.html,
      attachments: message.attachments,
      // The effect id becomes the Message-ID local part, so one reserved
      // effect has one message identity the local catcher can be read by.
      ...(messageId ? { messageId: `<${messageId}@brightpath.invalid>` } : {}),
    });
    const id = typeof info.messageId === 'string' ? info.messageId : '';
    return id ? { messageId: id } : {};
  } finally {
    transport.close();
  }
}
