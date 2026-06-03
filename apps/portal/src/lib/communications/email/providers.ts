/**
 * Email Provider Implementations: SendGrid, AWS SES, Resend
 */

import axios from 'axios';
import { supabase } from '@/integrations/supabase/client';
import { prodConsole } from "@/lib/production-logger";
import type { SendEmailRequest } from './types';
import { stripHtml, logEmailCommunication } from './helpers';

const SENDGRID_API_KEY = import.meta.env.VITE_SENDGRID_API_KEY || '';
const AWS_SES_REGION = import.meta.env.VITE_AWS_SES_REGION || 'us-east-1';
const RESEND_API_KEY = import.meta.env.VITE_RESEND_API_KEY || '';
const FROM_EMAIL = import.meta.env.VITE_FROM_EMAIL || 'onboarding@resend.dev';
const FROM_NAME = import.meta.env.VITE_FROM_NAME || 'BrightPath School';

export const EMAIL_PROVIDER = import.meta.env.VITE_EMAIL_PROVIDER || 'sendgrid';

export async function sendViaSendGrid(request: SendEmailRequest): Promise<void> {
    const recipients = Array.isArray(request.to) ? request.to : [request.to];
    const payload = {
        personalizations: [{ to: recipients.map(email => ({ email })), cc: request.cc?.map(email => ({ email })), bcc: request.bcc?.map(email => ({ email })) }],
        from: { email: FROM_EMAIL, name: FROM_NAME },
        reply_to: request.replyTo ? { email: request.replyTo } : undefined,
        subject: request.subject,
        content: [
            { type: 'text/plain', value: request.textContent || stripHtml(request.htmlContent) },
            { type: 'text/html', value: request.htmlContent },
        ],
        attachments: request.attachments,
    };
    try {
        await axios.post('https://api.sendgrid.com/v3/mail/send', payload, { headers: { 'Authorization': `Bearer ${SENDGRID_API_KEY}`, 'Content-Type': 'application/json' } });
        await logEmailCommunication(recipients, request.subject, request.htmlContent, 'sent');
    } catch (error: unknown) {
        const err = error as { response?: { data?: unknown }; message?: string };
        prodConsole.error('[Email] SendGrid error:', err.response?.data || err);
        await logEmailCommunication(recipients, request.subject, request.htmlContent, 'failed', err.message);
        throw error;
    }
}

export async function sendViaAWSSES(request: SendEmailRequest): Promise<void> {
    const recipients = Array.isArray(request.to) ? request.to : [request.to];
    try {
        const { error } = await supabase.functions.invoke('send-email-ses', {
            body: { to: recipients, subject: request.subject, htmlContent: request.htmlContent, textContent: request.textContent || stripHtml(request.htmlContent), from: `${FROM_NAME} <${FROM_EMAIL}>`, cc: request.cc, bcc: request.bcc, replyTo: request.replyTo, region: AWS_SES_REGION },
        });
        if (error) throw error;
        await logEmailCommunication(recipients, request.subject, request.htmlContent, 'sent');
    } catch (error: unknown) {
        const err = error as { message?: string };
        prodConsole.error('[Email] AWS SES error:', err);
        await logEmailCommunication(recipients, request.subject, request.htmlContent, 'failed', err.message);
        throw error;
    }
}

export async function sendViaResend(request: SendEmailRequest): Promise<void> {
    const recipients = Array.isArray(request.to) ? request.to : [request.to];
    const payload = { from: `${FROM_NAME} <${FROM_EMAIL}>`, to: recipients, subject: request.subject, html: request.htmlContent, text: request.textContent || stripHtml(request.htmlContent), cc: request.cc, bcc: request.bcc, reply_to: request.replyTo };
    try {
        await axios.post('https://api.resend.com/emails', payload, { headers: { 'Authorization': `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' } });
        await logEmailCommunication(recipients, request.subject, request.htmlContent, 'sent');
    } catch (error: unknown) {
        const err = error as { response?: { data?: unknown }; message?: string };
        prodConsole.error('[Email] Resend error:', err.response?.data || err);
        await logEmailCommunication(recipients, request.subject, request.htmlContent, 'failed', err.message);
        throw error;
    }
}
