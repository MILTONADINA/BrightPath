import { backendApi } from '@/lib/api/backendApi';
import { prodConsole } from "@/lib/production-logger";

/**
 * Strip HTML tags for plain text version
 */
export function stripHtml(html: string): string {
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
export async function logEmailCommunication(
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
