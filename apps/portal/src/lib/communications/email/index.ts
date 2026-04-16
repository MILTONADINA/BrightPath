export type { SendEmailRequest } from './types';
export { stripHtml } from './helpers';
export { EMAIL_PROVIDER, sendViaSendGrid, sendViaAWSSES, sendViaResend } from './providers';
export { EMAIL_TEMPLATES, sendWelcomeEmail, sendFeeInvoiceEmail, sendPaymentReceiptEmail } from './templates';

import type { SendEmailRequest } from './types';
import { EMAIL_PROVIDER, sendViaSendGrid, sendViaAWSSES, sendViaResend } from './providers';

/**
 * Send email (auto-selects provider)
 */
export async function sendEmail(request: SendEmailRequest): Promise<void> {
    switch (EMAIL_PROVIDER) {
        case 'sendgrid': return await sendViaSendGrid(request);
        case 'ses': return await sendViaAWSSES(request);
        case 'resend': return await sendViaResend(request);
        default: throw new Error(`Email provider "${EMAIL_PROVIDER}" not implemented. Use: sendgrid, ses, or resend`);
    }
}

/**
 * Send bulk emails
 */
export async function sendBulkEmails(
    recipients: Array<{ email: string; data?: Record<string, unknown> }>,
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
                return sendEmail({ to: recipient.email, subject, htmlContent: html });
            })
        );
    }
}
