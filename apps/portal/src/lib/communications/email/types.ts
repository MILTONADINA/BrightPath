export interface SendEmailRequest {
    to: string | string[];
    subject: string;
    htmlContent: string;
    textContent?: string;
    cc?: string[];
    bcc?: string[];
    replyTo?: string;
    attachments?: Array<{
        content: string;
        filename: string;
        type: string;
        disposition?: 'attachment' | 'inline';
    }>;
}
