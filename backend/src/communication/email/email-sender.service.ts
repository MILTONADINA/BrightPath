import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailOptions, EmailResult } from './email.service';
import { isReleaseRestrictedRuntime } from '../../common/guards/release-admission.guard';
import { replaceTagsLinear } from '../../common/linear-tag-strip.helper';
import { ApiReplayEffectBoundaryService } from '../../common/api-replay/api-replay-effect-boundary.service';
import { SystemEmailBoundaryService } from './system-email/system-email-boundary.service';
import type { EmailDeliveryContext } from './email-boundary-context';
import {
  EMAIL_EFFECT_ERRORS,
  deliverEmailThroughEffectBoundary,
} from './email-effect-delivery.helper';
import {
  assertMailSinkAdmitted,
  deliverToSmtpSink,
  smtpSinkConfig,
} from './email-smtp-sink.helper';
import { assertResendTransportAdmitted } from './email-resend-transport.helper';
import { SystemEmailReleaseAdmission } from './system-email/system-email-release-admission.helper';

/**
 * BPB-API-REPLAY FR-006 / FR-007 / US-56.2: transactional email is the one V1
 * external effect (OWNER-PROVIDER-001), so it is initiated ONLY through
 * ApiReplayEffectBoundaryService: headroom and a durable audit fact are
 * reserved first, authority and profile admission are rechecked at the
 * boundary, and an unknown outcome stays INDETERMINATE until reconciliation.
 *
 * No live provider client exists here. A send without an effect context
 * (tenant, school, actor, intent) cannot be reserved, so it never leaves the
 * process: an explicit development/test runtime simulates it (or delivers it to
 * the local SMTP catcher when MAIL_SINK_ENABLED is set — see
 * email-smtp-sink.helper), anything else reports non-delivery.
 */
@Injectable()
export class EmailSenderService {
  readonly logger = new Logger(EmailSenderService.name);
  readonly defaultFrom: string;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly effects?: ApiReplayEffectBoundaryService,
    @Optional() private readonly systemEmails?: SystemEmailBoundaryService,
    @Optional() admission?: SystemEmailReleaseAdmission,
  ) {
    assertMailSinkAdmitted(process.env);
    // EmailModule's async boundary factory checks the signed transport admission.
    // Direct construction without that provider retains the fail-closed boot guard.
    if (!admission) assertResendTransportAdmitted(process.env);
    this.defaultFrom =
      process.env.MAIL_FROM?.trim() || process.env.EMAIL_FROM?.trim() || '';
  }

  async sendEmail(
    options: EmailOptions,
    effect?: EmailDeliveryContext,
  ): Promise<EmailResult> {
    if (effect && 'kind' in effect && effect.kind === 'system') {
      return this.systemEmails
        ? this.systemEmails.send(effect, options)
        : { success: false, error: EMAIL_EFFECT_ERRORS.denied };
    }
    if (effect && 'kind' in effect && effect.kind !== 'tenant')
      return { success: false, error: EMAIL_EFFECT_ERRORS.denied };
    const from = options.from?.trim() || this.defaultFrom;
    if (!from) return { success: false, error: 'EMAIL_SENDER_NOT_CONFIGURED' };
    const message = { ...options, from };
    if (effect) {
      if (!this.effects) {
        // Fail closed: without the boundary nothing may be initiated.
        return { success: false, error: EMAIL_EFFECT_ERRORS.denied };
      }
      return deliverEmailThroughEffectBoundary(
        this.effects,
        this.prisma,
        effect,
        message,
      );
    }
    const recipients = Array.isArray(options.to) ? options.to : [options.to];
    // INV-TRUTH-247: a release-restricted runtime never simulates a send.
    if (!isReleaseRestrictedRuntime(process.env)) {
      const sink = smtpSinkConfig();
      if (sink) {
        // Local staging catcher (Mailpit): a real SMTP delivery to the local
        // catcher so a recorded run can read what was sent. Any refusal is
        // reported as non-delivery; the sink never leaks a provider message.
        try {
          return { success: true, ...(await deliverToSmtpSink(sink, message)) };
        } catch {
          return { success: false, error: 'EMAIL_SINK_UNAVAILABLE' };
        }
      }
      // Dev-only simulation: nothing leaves the process, so no external effect.
      const mockId = `mock-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
      this.logger.log(
        `[SIMULATED] (dev) Email accepted for ${recipients.length} recipient(s)`,
      );
      return { success: true, messageId: mockId };
    }
    // FAIL-CLOSED: an unscoped send has no reservation, audit fact or
    // effect-time recheck, so it is never initiated. Report non-delivery so
    // callers (OTP, invitations, broadcast counters) never record a
    // fabricated delivery.
    this.logger.error(
      'Unscoped email refused: email is initiated only through the effect boundary',
    );
    return { success: false, error: 'EMAIL_NOT_CONFIGURED' };
  }

  /**
   * Per-recipient sends through sendEmail(), so every message meets the same
   * boundary rule. No provider batch call exists (it would bypass the
   * per-effect reservation and recheck).
   */
  async sendBulkEmail(
    recipients: Array<{ email: string; name?: string }>,
    subject: string,
    html: string,
    tenantId?: string,
  ): Promise<{ sent: number; failed: number }> {
    let sent = 0;
    let failed = 0;
    for (const recipient of recipients) {
      const result = await this.sendEmail({
        to: recipient.email,
        subject,
        html,
      });
      if (result.success) sent++;
      else failed++;
    }
    if (tenantId) {
      await this.logEmail(tenantId, subject, recipients.length, sent, failed);
    }
    return { sent, failed };
  }

  async logEmail(
    tenantId: string,
    subject: string,
    recipientCount: number,
    sentCount: number,
    failedCount: number,
  ): Promise<void> {
    try {
      await this.prisma.broadcast_logs.create({
        data: {
          tenant_id: tenantId,
          broadcast_type: 'email',
          subject,
          content: `Email notification`,
          recipient_count: recipientCount,
          sent_count: sentCount,
          delivered_count: sentCount,
          failed_count: failedCount,
          // System-initiated log (no interactive sender). initiated_by is a
          // nullable FK to users; a synthetic all-zero UUID has no matching
          // row and makes the insert throw, so persist null instead.
          initiated_by: null,
          sent_at: new Date(),
          channels: ['email'],
        },
      });
    } catch {
      this.logger.warn('Failed to log email to database');
    }
  }

  stripHtml(html: string): string {
    // Linear-time strip (CWE-1333): see replaceTagsLinear.
    return replaceTagsLinear(html, '').trim();
  }
}
