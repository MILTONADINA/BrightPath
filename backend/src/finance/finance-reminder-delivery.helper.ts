import * as nodemailer from 'nodemailer';

/**
 * Outcome of an actual fee-reminder delivery attempt.
 *
 * `sent`    — the provider accepted the message (only the email channel, which
 *             this backend delivers itself, can report this).
 * `queued`  — logged, but THIS backend did not itself perform/confirm delivery
 *             (sms / whatsapp / in_app are delivered by the portal's edge
 *             functions before the log call; the backend cannot claim a real
 *             provider success for them, so it must not stamp 'sent').
 * `failed`  — a delivery the backend owns (email) could not be performed.
 */
export type ReminderDeliveryOutcome = {
  status: 'sent' | 'queued' | 'failed';
  message?: string;
};

export interface ReminderPayload {
  channel: string;
  emails?: string[];
  subject?: string;
  message?: string;
}

/**
 * R16-06: perform the ACTUAL fee-reminder delivery and report a truthful outcome.
 *
 * The previous sendReminder() unconditionally wrote fee_reminder_logs.status =
 * 'sent' and returned { success: true } without sending anything — a fabricated
 * delivery that lied to the bursar's success toast AND inflated the reminder
 * delivery-rate dashboard (FinanceFeeRemindersService.stats counts 'sent').
 *
 * For the email channel (the only one this backend delivers) we send via SMTP,
 * mirroring FinanceEmailService.sendReceiptEmail: it degrades gracefully to a
 * 'failed' outcome (NOT a fabricated success) when no provider is configured or
 * there are no recipients, and only reports 'sent' after nodemailer accepts the
 * message. For sms / whatsapp / in_app the backend does not perform the send, so
 * it returns 'queued' rather than claiming a provider success it cannot verify.
 */
export async function deliverInvoiceReminder(
  payload: ReminderPayload,
): Promise<ReminderDeliveryOutcome> {
  if (payload.channel !== 'email') {
    // The backend is not the provider for these channels — log honestly as
    // queued instead of fabricating a 'sent' it never performed/confirmed.
    return { status: 'queued' };
  }

  const recipients = (payload.emails ?? []).filter((e) => !!e);
  if (recipients.length === 0) {
    return { status: 'failed', message: 'No recipient email addresses' };
  }

  const host = process.env.SMTP_HOST;
  if (!host) {
    // No fabricated success: surface that nothing was sent so the bursar UI and
    // the delivery-rate stats reflect reality.
    return { status: 'failed', message: 'Email provider not configured' };
  }

  try {
    const port = Number(process.env.SMTP_PORT ?? 587);
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
    await transporter.sendMail({
      from:
        process.env.MAIL_FROM ??
        process.env.EMAIL_FROM ??
        'no-reply@brightpath.africa',
      to: recipients,
      subject: payload.subject ?? 'Payment reminder',
      text: payload.message ?? 'You have an outstanding fee invoice.',
    });
    return { status: 'sent' };
  } catch (err) {
    return {
      status: 'failed',
      message: (err as Error)?.message ?? 'Reminder delivery failed',
    };
  }
}
