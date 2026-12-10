/**
 * Slice C3: the system-email provider port over the ONE transport BrightPath
 * already has. It is the same nodemailer path EmailSenderService reaches for
 * the local staging Mailpit catcher (`MAIL_SINK_ENABLED=true`,
 * email-smtp-sink.helper.ts), reused directly instead of re-entering
 * EmailService: that facade has no idempotency-key input and would hand the
 * message back through the effect boundary this adapter is already behind.
 *
 * Deliberately narrow (ESE "Abuse, storage and operations"):
 *  - SMTP is development/test only; production requires the exact Resend
 *    transport's signed admission, re-read immediately before initiation;
 *  - credentials are resolved by configuration name, never logged;
 *  - the reserved effect id is the provider idempotency key and becomes the
 *    Message-ID, so one effect has exactly one message identity;
 *  - every failure rejects, so the boundary keeps the effect INDETERMINATE;
 *  - no recipient, subject or body is logged here.
 *
 * Resend (OWNER-PROVIDER-001 Option A): when EMAIL_TRANSPORT=resend
 * explicitly selects the admitted transport, the message goes
 * to Resend over HTTP instead (email-resend-transport.helper.ts). Selection
 * never falls back to the sink, and a missing key rejects before any call.
 */
import { isReleaseRestrictedRuntime } from '../../../common/guards/release-admission.guard';
import {
  deliverToSmtpSink,
  smtpSinkConfig,
  type SmtpSinkConfig,
} from '../email-smtp-sink.helper';
import {
  isResendTransportSelected,
  resendTransportConfig,
  sendViaResend,
  type ResendMessage,
  type ResendTransportConfig,
} from '../email-resend-transport.helper';
import type { EmailSendOutcome } from '../email-retry.util';
import { DefinitiveSystemEmailFailure } from './system-email-failure.helper';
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

/** The Resend transport, injectable like the sink transport. */
export type SystemEmailResendTransport = (
  config: ResendTransportConfig,
  message: ResendMessage,
  effectId: string,
) => Promise<EmailSendOutcome>;

export class SystemEmailSinkProvider implements SystemEmailProvider {
  constructor(
    private readonly env: () => Readonly<
      Record<string, string | undefined>
    > = () => process.env,
    private readonly transport: SystemEmailSinkTransport = deliverToSmtpSink,
    private readonly resend: SystemEmailResendTransport = sendViaResend,
    private readonly productionAdmission?: (context: object) => Promise<boolean>,
    private readonly practiceAdmission: () => boolean = () => false,
  ) {}

  async initiate(
    envelope: SystemEmailEnvelope,
    idempotencyKey: string,
  ): Promise<{ reference: string }> {
    // The boundary passes the durable effect id; anything else is not a key.
    if (typeof idempotencyKey !== 'string' || !UUID.test(idempotencyKey))
      throw new Error(SYSTEM_EMAIL_PROVIDER_KEY_INVALID);
    const env = this.env();
    const restricted = isReleaseRestrictedRuntime(env);
    const productionAdmitted = restricted
      ? (await this.productionAdmission?.({ effectId: idempotencyKey })) === true
      : false;
    if (restricted && !productionAdmitted)
      throw new Error(SYSTEM_EMAIL_PROVIDER_UNAVAILABLE);
    const message = {
      to: envelope.to,
      from: envelope.from,
      subject: envelope.subject,
      html: envelope.html,
      text: envelope.text,
    };
    let delivered: { messageId?: string };
    if (isResendTransportSelected(env)) {
      const resend = resendTransportConfig(env, productionAdmitted, this.practiceAdmission());
      if (!resend) throw new Error(SYSTEM_EMAIL_PROVIDER_UNAVAILABLE);
      const outcome = await this.resend(resend, message, idempotencyKey);
      // A closed outcome code only: never provider text, recipient or key.
      if (!outcome.success && outcome.error === 'EMAIL_DELIVERY_FAILED')
        throw new DefinitiveSystemEmailFailure();
      if (!outcome.success)
        throw new Error(outcome.error ?? SYSTEM_EMAIL_PROVIDER_REFUSED);
      delivered = { messageId: outcome.messageId };
    } else {
      const sink = smtpSinkConfig(env);
      if (!sink) throw new Error(SYSTEM_EMAIL_PROVIDER_UNAVAILABLE);
      delivered = await this.transport(sink, message, idempotencyKey);
    }
    // A missing or malformed transport reference is never guessed into one.
    const reference =
      typeof delivered.messageId === 'string' ? delivered.messageId.trim() : '';
    if (!reference || reference.length > 512)
      throw new Error(SYSTEM_EMAIL_PROVIDER_REFUSED);
    return { reference };
  }
}
