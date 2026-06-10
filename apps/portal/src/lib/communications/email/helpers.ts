// NOTE: the backend POST /communication/logs sink was removed (no backing
// table). logEmailCommunication is now a no-op, so the API client and logger
// imports are intentionally gone. Restore them with the POST when a
// communication_logs table + endpoint exist.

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
    _recipients: string[],
    _subject: string,
    _message: string,
    _status: 'sent' | 'failed',
    _error?: string
): Promise<void> {
    // GATED: POST /communication/logs has no backing table (no communication_logs
    // model) — it was a best-effort logging sink. Made a no-op so every email send
    // doesn't fire a doomed request. When a communication_logs table + endpoint
    // exist (guarded migration), restore the POST below:
    //   await backendApi.post('/communication/logs', { logs: _recipients.map(...) });
    return;
}
