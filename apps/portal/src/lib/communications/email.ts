/**
 * Email Service Integration
 * 
 * Send emails via SendGrid or AWS SES
 */

import axios from 'axios';
import { backendApi } from '@/lib/api/backendApi';
import { supabase } from '@/integrations/supabase/client'; // Only for Edge Functions
import { prodConsole } from "@/lib/production-logger";

// Configuration
const EMAIL_PROVIDER = import.meta.env.VITE_EMAIL_PROVIDER || 'sendgrid'; // sendgrid | ses | resend
const SENDGRID_API_KEY = import.meta.env.VITE_SENDGRID_API_KEY || '';
const AWS_SES_REGION = import.meta.env.VITE_AWS_SES_REGION || 'us-east-1';
const RESEND_API_KEY = import.meta.env.VITE_RESEND_API_KEY || '';
const FROM_EMAIL = import.meta.env.VITE_FROM_EMAIL || 'noreply@brightpath.school';
const FROM_NAME = import.meta.env.VITE_FROM_NAME || 'BrightPath School';

export interface SendEmailRequest {
    to: string | string[];
    subject: string;
    htmlContent: string;
    textContent?: string;
    cc?: string[];
    bcc?: string[];
    replyTo?: string;
    attachments?: Array<{
        content: string; // Base64 encoded
        filename: string;
        type: string;
        disposition?: 'attachment' | 'inline';
    }>;
}

/**
 * Send email via SendGrid
 */
async function sendViaSendGrid(request: SendEmailRequest): Promise<void> {
    const recipients = Array.isArray(request.to) ? request.to : [request.to];

    const payload = {
        personalizations: [
            {
                to: recipients.map(email => ({ email })),
                cc: request.cc?.map(email => ({ email })),
                bcc: request.bcc?.map(email => ({ email })),
            },
        ],
        from: {
            email: FROM_EMAIL,
            name: FROM_NAME,
        },
        reply_to: request.replyTo ? { email: request.replyTo } : undefined,
        subject: request.subject,
        content: [
            {
                type: 'text/plain',
                value: request.textContent || stripHtml(request.htmlContent),
            },
            {
                type: 'text/html',
                value: request.htmlContent,
            },
        ],
        attachments: request.attachments,
    };

    try {
        await axios.post('https://api.sendgrid.com/v3/mail/send', payload, {
            headers: {
                'Authorization': `Bearer ${SENDGRID_API_KEY}`,
                'Content-Type': 'application/json',
            },
        });

        // Log email
        await logEmailCommunication(recipients, request.subject, request.htmlContent, 'sent');
    } catch (error: unknown) {
        const err = error as { response?: { data?: unknown }; message?: string };
        prodConsole.error('[Email] SendGrid error:', err.response?.data || err);
        await logEmailCommunication(recipients, request.subject, request.htmlContent, 'failed', err.message);
        throw error;
    }
}

/**
 * Send email via AWS SES (using Supabase Edge Function)
 */
async function sendViaAWSSES(request: SendEmailRequest): Promise<void> {
    const recipients = Array.isArray(request.to) ? request.to : [request.to];

    try {
        const { error } = await supabase.functions.invoke('send-email-ses', {
            body: {
                to: recipients,
                subject: request.subject,
                htmlContent: request.htmlContent,
                textContent: request.textContent || stripHtml(request.htmlContent),
                from: `${FROM_NAME} <${FROM_EMAIL}>`,
                cc: request.cc,
                bcc: request.bcc,
                replyTo: request.replyTo,
                region: AWS_SES_REGION,
            },
        });

        if (error) {
            throw error;
        }

        await logEmailCommunication(recipients, request.subject, request.htmlContent, 'sent');
    } catch (error: unknown) {
        const err = error as { message?: string };
        prodConsole.error('[Email] AWS SES error:', err);
        await logEmailCommunication(recipients, request.subject, request.htmlContent, 'failed', err.message);
        throw error;
    }
}

/**
 * Send email via Resend
 */
async function sendViaResend(request: SendEmailRequest): Promise<void> {
    const recipients = Array.isArray(request.to) ? request.to : [request.to];

    const payload = {
        from: `${FROM_NAME} <${FROM_EMAIL}>`,
        to: recipients,
        subject: request.subject,
        html: request.htmlContent,
        text: request.textContent || stripHtml(request.htmlContent),
        cc: request.cc,
        bcc: request.bcc,
        reply_to: request.replyTo,
    };

    try {
        await axios.post('https://api.resend.com/emails', payload, {
            headers: {
                'Authorization': `Bearer ${RESEND_API_KEY}`,
                'Content-Type': 'application/json',
            },
        });

        await logEmailCommunication(recipients, request.subject, request.htmlContent, 'sent');
    } catch (error: unknown) {
        const err = error as { response?: { data?: unknown }; message?: string };
        prodConsole.error('[Email] Resend error:', err.response?.data || err);
        await logEmailCommunication(recipients, request.subject, request.htmlContent, 'failed', err.message);
        throw error;
    }
}

/**
 * Send email (auto-selects provider)
 */
export async function sendEmail(request: SendEmailRequest): Promise<void> {
    switch (EMAIL_PROVIDER) {
        case 'sendgrid':
            return await sendViaSendGrid(request);
        case 'ses':
            return await sendViaAWSSES(request);
        case 'resend':
            return await sendViaResend(request);
        default:
            throw new Error(`Email provider "${EMAIL_PROVIDER}" not implemented. Use: sendgrid, ses, or resend`);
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
    // Send in batches of 100
    const BATCH_SIZE = 100;

    for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
        const batch = recipients.slice(i, i + BATCH_SIZE);

        await Promise.all(
            batch.map(recipient => {
                // Replace template variables
                let html = htmlTemplate;
                if (recipient.data) {
                    Object.entries(recipient.data).forEach(([key, value]) => {
                        html = html.replace(new RegExp(`{{${key}}}`, 'g'), String(value));
                    });
                }

                return sendEmail({
                    to: recipient.email,
                    subject,
                    htmlContent: html,
                });
            })
        );
    }
}

/**
 * Email templates
 */
export const EMAIL_TEMPLATES = {
    WELCOME: (studentName: string, parentName: string, schoolName: string) => ({
        subject: `Welcome to ${schoolName}`,
        html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #4F46E5; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background: #f9fafb; }
          .footer { padding: 20px; text-align: center; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${schoolName}</h1>
          </div>
          <div class="content">
            <h2>Welcome!</h2>
            <p>Dear ${parentName},</p>
            <p>We are delighted to welcome ${studentName} to ${schoolName}. We look forward to an excellent academic year together.</p>
            <p>You can access the parent portal at: <a href="${window.location.origin}">${window.location.origin}</a></p>
            <p>If you have any questions, please don't hesitate to contact us.</p>
            <p>Best regards,<br>${schoolName} Administration</p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} ${schoolName}. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    }),

    FEE_INVOICE: (parentName: string, studentName: string, invoiceNumber: string, amount: number, dueDate: string) => ({
        subject: `Fee Invoice - ${studentName}`,
        html: `
      <!DOCTYPE html>
      <html>
      <body style="font-family: Arial, sans-serif;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Fee Invoice</h2>
          <p>Dear ${parentName},</p>
          <p>Please find below the fee invoice for ${studentName}:</p>
          <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
            <tr>
              <td style="padding: 10px; border: 1px solid #ddd;"><strong>Invoice Number:</strong></td>
              <td style="padding: 10px; border: 1px solid #ddd;">${invoiceNumber}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border: 1px solid #ddd;"><strong>Amount Due:</strong></td>
              <td style="padding: 10px; border: 1px solid #ddd;">KES ${amount.toLocaleString()}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border: 1px solid #ddd;"><strong>Due Date:</strong></td>
              <td style="padding: 10px; border: 1px solid #ddd;">${dueDate}</td>
            </tr>
          </table>
          <p>Please make payment before the due date to avoid inconvenience.</p>
          <p>Thank you for your cooperation.</p>
          <p>Best regards,<br>BrightPath School</p>
        </div>
      </body>
      </html>
    `,
    }),

    PAYMENT_RECEIPT: (parentName: string, studentName: string, receiptNumber: string, amount: number, paymentDate: string) => ({
        subject: `Payment Receipt - ${receiptNumber}`,
        html: `
      <!DOCTYPE html>
      <html>
      <body style="font-family: Arial, sans-serif;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Payment Receipt</h2>
          <p>Dear ${parentName},</p>
          <p>Thank you for your payment. This is to confirm receipt of:</p>
          <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
            <tr>
              <td style="padding: 10px; border: 1px solid #ddd;"><strong>Receipt Number:</strong></td>
              <td style="padding: 10px; border: 1px solid #ddd;">${receiptNumber}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border: 1px solid #ddd;"><strong>Student:</strong></td>
              <td style="padding: 10px; border: 1px solid #ddd;">${studentName}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border: 1px solid #ddd;"><strong>Amount Paid:</strong></td>
              <td style="padding: 10px; border: 1px solid #ddd;">KES ${amount.toLocaleString()}</td>
            </tr>
            <tr>
              <td style="padding: 10px; border: 1px solid #ddd;"><strong>Payment Date:</strong></td>
              <td style="padding: 10px; border: 1px solid #ddd;">${paymentDate}</td>
            </tr>
          </table>
          <p>Keep this receipt for your records.</p>
          <p>Best regards,<br>BrightPath School</p>
        </div>
      </body>
      </html>
    `,
    }),

    REPORT_CARD: (parentName: string, studentName: string, term: string, downloadLink: string) => ({
        subject: `Report Card - ${studentName} - ${term}`,
        html: `
      <!DOCTYPE html>
      <html>
      <body style="font-family: Arial, sans-serif;">
        <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Report Card Available</h2>
          <p>Dear ${parentName},</p>
          <p>The report card for ${studentName} for ${term} is now available.</p>
          <p>
            <a href="${downloadLink}" style="display: inline-block; padding: 12px 24px; background: #4F46E5; color: white; text-decoration: none; border-radius: 4px;">
              Download Report Card
            </a>
          </p>
          <p>Please review the report and feel free to contact us if you have any questions.</p>
          <p>Best regards,<br>BrightPath School</p>
        </div>
      </body>
      </html>
    `,
    }),
};

/**
 * Send welcome email
 */
export async function sendWelcomeEmail(
    parentEmail: string,
    parentName: string,
    studentName: string,
    schoolName: string
): Promise<void> {
    const template = EMAIL_TEMPLATES.WELCOME(studentName, parentName, schoolName);
    await sendEmail({
        to: parentEmail,
        subject: template.subject,
        htmlContent: template.html,
    });
}

/**
 * Send fee invoice email
 */
export async function sendFeeInvoiceEmail(
    parentEmail: string,
    parentName: string,
    studentName: string,
    invoiceNumber: string,
    amount: number,
    dueDate: string
): Promise<void> {
    const template = EMAIL_TEMPLATES.FEE_INVOICE(parentName, studentName, invoiceNumber, amount, dueDate);
    await sendEmail({
        to: parentEmail,
        subject: template.subject,
        htmlContent: template.html,
    });
}

/**
 * Send payment receipt email
 */
export async function sendPaymentReceiptEmail(
    parentEmail: string,
    parentName: string,
    studentName: string,
    receiptNumber: string,
    amount: number,
    paymentDate: string
): Promise<void> {
    const template = EMAIL_TEMPLATES.PAYMENT_RECEIPT(parentName, studentName, receiptNumber, amount, paymentDate);
    await sendEmail({
        to: parentEmail,
        subject: template.subject,
        htmlContent: template.html,
    });
}

/**
 * Strip HTML tags for plain text version
 */
function stripHtml(html: string): string {
    return html
        .replace(/<style[^>]*>.*?<\/style>/gi, '')
        .replace(/<script[^>]*>.*?<\/script>/gi, '')
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Log email to communication_logs
 */
async function logEmailCommunication(
    recipients: string[],
    subject: string,
    message: string,
    status: 'sent' | 'failed',
    error?: string
): Promise<void> {
    try {
        const logs = recipients.map(recipient => ({
            channel: 'email',
            recipient,
            recipient_contact: recipient,
            recipient_type: 'email' as const,
            type: 'transactional' as const,
            subject,
            message,
            status,
            sent_at: new Date().toISOString(),
            metadata: error ? { error } : undefined,
        }));

        await backendApi.post('/communication/logs', { logs });
    } catch (err) {
        prodConsole.error('[Email] Failed to log communication:', err);
    }
}
