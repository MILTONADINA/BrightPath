export type { SendEmailRequest } from './types';
export { stripHtml } from './helpers';
export { EMAIL_TEMPLATES, sendWelcomeEmail, sendFeeInvoiceEmail, sendPaymentReceiptEmail } from './templates';

import { backendApi } from '@/lib/api/backendApi';
import type { SendEmailRequest } from './types';

/**
 * Send an email.
 *
 * SECURITY (audit F-036): provider secrets (SendGrid/Resend/SES API keys) must
 * NEVER live in the client bundle — any VITE_-prefixed value is compiled into the
 * public JS and is trivially extractable. Email is therefore sent by the backend,
 * which owns the provider credentials. The client only hands the backend the
 * message; the backend authenticates the caller (JWT), scopes by tenant, and
 * relays to the configured provider (Resend) via EmailSenderService.
 *
 * Backend route: POST /communications/email (tenant derived from JWT).
 */
export async function sendEmail(request: SendEmailRequest): Promise<void> {
    await backendApi.post('/communications/email', {
        recipient_id: request.recipientId,
        recipient_type: request.recipientType,
        subject: request.subject,
        htmlContent: request.htmlContent,
        textContent: request.textContent,
    });
}

/**
 * Send bulk emails. Templated per recipient, then relayed through the backend
 * (same secret-free path as sendEmail).
 */
export async function sendBulkEmails(
    recipients: Array<{
        recipientId: string;
        recipientType: SendEmailRequest['recipientType'];
        data?: Record<string, unknown>;
    }>,
    subject: string,
    htmlTemplate: string
): Promise<void> {
    const BATCH_SIZE = 100;
    for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
        const batch = recipients.slice(i, i + BATCH_SIZE);
        await Promise.all(
            batch.map(recipient => {
                let html = htmlTemplate;
                if (recipient.data) {
                    Object.entries(recipient.data).forEach(([key, value]) => {
                        html = html.replace(new RegExp(`{{${key}}}`, 'g'), String(value));
                    });
                }
                return sendEmail({
                    recipientId: recipient.recipientId,
                    recipientType: recipient.recipientType,
                    subject,
                    htmlContent: html,
                });
            })
        );
    }
}
