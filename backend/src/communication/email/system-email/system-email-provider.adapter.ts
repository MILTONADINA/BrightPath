/**
 * Slice C3: the system-email provider port over the ONE transport BrightPath
 * already has. It is the same nodemailer path EmailSenderService reaches for
 * the local staging Mailpit catcher (`MAIL_SINK_ENABLED=true`,
 * email-smtp-sink.helper.ts), reused directly instead of re-entering
 * EmailService: that facade has no idempotency-key input and would hand the
 * message back through the effect boundary this adapter is already behind.
 *
 * Deliberately narrow (ESE "Abuse, storage and operations"):
 *  - reachable only in an explicit development/test runtime whose sink is
 *    configured; a release-restricted runtime leaves smtpSinkConfig() null, so
 *    a deployment can never initiate a system message from here;
 *  - no live key, no new provider and no new credential;
 *  - the reserved effect id is the provider idempotency key and becomes the
 *    Message-ID, so one effect has exactly one message identity;
 *  - every failure rejects, so the boundary keeps the effect INDETERMINATE;
 *  - no recipient, subject or body is logged here.
 */
import { isExplicitDevelopmentOrTest } from '../../../common/runtime-environment';
import {
  deliverToSmtpSink,
  smtpSinkConfig,
  type SmtpSinkConfig,
} from '../email-smtp-sink.helper';
import type {
  SystemEmailEnvelope,
  SystemEmailProvider,
} from './system-email-boundary.types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const SYSTEM_EMAIL_PROVIDER_UNAVAILABLE =
  'SYSTEM_EMAIL_PROVIDER_UNAVAILABLE';
export const SYSTEM_EMAIL_PROVIDER_KEY_INVALID =
  'SYSTEM_EMAIL_PROVIDER_KEY_INVALID';
export const SYSTEM_EMAIL_PROVIDER_REFUSED = 'SYSTEM_EMAIL_PROVIDER_REFUSED';

/** The sink transport, injectable so a test can prove the key it receives. */
export type SystemEmailSinkTransport = (
  config: SmtpSinkConfig,
  message: {
    readonly to: string;
    readonly from: string;
    readonly subject: string;
    readonly html: string;
    readonly text: string;
  },
  idempotencyKey: string,
) => Promise<{ messageId?: string }>;

export class SystemEmailSinkProvider implements SystemEmailProvider {
  constructor(
    private readonly env: () => Readonly<
      Record<string, string | undefined>
    > = () => process.env,
    private readonly transport: SystemEmailSinkTransport = deliverToSmtpSink,
  ) {}

  async initiate(
    envelope: SystemEmailEnvelope,
    idempotencyKey: string,
  ): Promise<{ reference: string }> {
    // The boundary passes the durable effect id; anything else is not a key.
    if (typeof idempotencyKey !== 'string' || !UUID.test(idempotencyKey))
      throw new Error(SYSTEM_EMAIL_PROVIDER_KEY_INVALID);
    const env = this.env();
    const sink = isExplicitDevelopmentOrTest(env.NODE_ENV)
      ? smtpSinkConfig(env)
      : null;
    if (!sink) throw new Error(SYSTEM_EMAIL_PROVIDER_UNAVAILABLE);
    const delivered = await this.transport(
      sink,
      {
        to: envelope.to,
        from: envelope.from,
        subject: envelope.subject,
        html: envelope.html,
        text: envelope.text,
      },
      idempotencyKey,
    );
    // A missing or malformed transport reference is never guessed into one.
    const reference =
      typeof delivered.messageId === 'string' ? delivered.messageId.trim() : '';
    if (!reference || reference.length > 512)
      throw new Error(SYSTEM_EMAIL_PROVIDER_REFUSED);
    return { reference };
  }
}
