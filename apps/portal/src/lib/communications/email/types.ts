export interface SendEmailRequest {
    recipientId: string;
    recipientType: 'student' | 'parent' | 'staff';
    subject: string;
    htmlContent: string;
    textContent?: string;
}
