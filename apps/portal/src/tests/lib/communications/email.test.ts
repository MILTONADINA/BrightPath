import { describe, it, expect, vi, beforeEach } from 'vitest';

// ------------------------------------------------------------------ mocks
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    post: vi.fn().mockResolvedValue({ data: null }),
  },
}));

import { backendApi } from '@/lib/api/backendApi';
import { sendEmail, sendBulkEmails, EMAIL_TEMPLATES } from '@/lib/communications/email';

const mockedBackendPost = vi.mocked(backendApi.post);

describe('EMAIL_TEMPLATES', () => {
  describe('WELCOME', () => {
    it('returns subject containing school name', () => {
      const t = EMAIL_TEMPLATES.WELCOME('Alice', 'Parent A', 'Sunshine Academy');
      expect(t.subject).toContain('Sunshine Academy');
    });

    it('html includes student and parent names', () => {
      const t = EMAIL_TEMPLATES.WELCOME('Alice', 'Parent A', 'Sunshine Academy');
      expect(t.html).toContain('Alice');
      expect(t.html).toContain('Parent A');
    });
  });

  describe('FEE_INVOICE', () => {
    it('subject includes student name', () => {
      const t = EMAIL_TEMPLATES.FEE_INVOICE('Parent A', 'Bob', 'INV-001', 5000, 'NGN', '2026-06-01');
      expect(t.subject).toContain('Bob');
    });

    it('html includes invoice number and amount', () => {
      const t = EMAIL_TEMPLATES.FEE_INVOICE('Parent A', 'Bob', 'INV-001', 5000, 'NGN', '2026-06-01');
      expect(t.html).toContain('INV-001');
      expect(t.html).toContain('5,000');
      expect(t.html).toContain('₦');
      expect(t.html).not.toContain('KES 5,000');
    });
  });

  describe('PAYMENT_RECEIPT', () => {
    it('subject includes receipt number', () => {
      const t = EMAIL_TEMPLATES.PAYMENT_RECEIPT('Parent A', 'Bob', 'REC-99', 2500, 'GHS', '2026-05-01');
      expect(t.subject).toContain('REC-99');
    });

    it('html includes paid amount and student name', () => {
      const t = EMAIL_TEMPLATES.PAYMENT_RECEIPT('Parent A', 'Bob', 'REC-99', 2500, 'GHS', '2026-05-01');
      expect(t.html).toContain('2,500');
      expect(t.html).toContain('Bob');
      expect(t.html).toContain('GH₵');
      expect(t.html).not.toContain('KES 2,500');
    });
  });

  describe('REPORT_CARD', () => {
    it('subject includes student name and term', () => {
      const t = EMAIL_TEMPLATES.REPORT_CARD('Parent A', 'Carol', 'Term 1 2026', 'https://example.com/report');
      expect(t.subject).toContain('Carol');
      expect(t.subject).toContain('Term 1 2026');
    });

    it('html contains the download link', () => {
      const t = EMAIL_TEMPLATES.REPORT_CARD('Parent A', 'Carol', 'Term 1', 'https://example.com/report');
      expect(t.html).toContain('https://example.com/report');
    });
  });
});

describe('sendEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedBackendPost.mockResolvedValue({ data: null });
  });

  it('routes the send through the backend (no provider secrets in client)', async () => {
    await sendEmail({
      to: 'parent@school.ke',
      subject: 'Test',
      htmlContent: '<p>Hello</p>',
    });

    expect(mockedBackendPost).toHaveBeenCalledWith(
      '/communications/email',
      expect.objectContaining({
        to: 'parent@school.ke',
        subject: 'Test',
        htmlContent: '<p>Hello</p>',
      })
    );
  });

  it('accepts an array of recipients', async () => {
    await sendEmail({
      to: ['a@school.ke', 'b@school.ke'],
      subject: 'Bulk',
      htmlContent: '<p>Hi</p>',
    });

    expect(mockedBackendPost).toHaveBeenCalledWith(
      '/communications/email',
      expect.objectContaining({
        to: ['a@school.ke', 'b@school.ke'],
      })
    );
  });

  it('throws when the backend call rejects', async () => {
    mockedBackendPost.mockRejectedValueOnce(new Error('Network error'));
    await expect(
      sendEmail({ to: 'x@y.com', subject: 'Fail', htmlContent: '<p>fail</p>' })
    ).rejects.toThrow('Network error');
  });

  it('is exported and callable', () => {
    expect(typeof sendEmail).toBe('function');
  });
});

describe('sendBulkEmails', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedBackendPost.mockResolvedValue({ data: null });
  });

  it('sends an email to each recipient', async () => {
    const recipients = [
      { email: 'a@school.ke' },
      { email: 'b@school.ke' },
      { email: 'c@school.ke' },
    ];

    await sendBulkEmails(recipients, 'Newsletter', '<p>Hello {{name}}</p>');

    expect(mockedBackendPost).toHaveBeenCalledTimes(3);
  });

  it('replaces template variables in html content', async () => {
    const recipients = [{ email: 'parent@school.ke', data: { name: 'Alice' } }];

    await sendBulkEmails(recipients, 'Welcome', '<p>Hello {{name}}</p>');

    const payload = mockedBackendPost.mock.calls[0][1] as { htmlContent?: string };
    expect(payload?.htmlContent).toContain('Alice');
  });

  it('handles more than 100 recipients in batches', async () => {
    const recipients = Array.from({ length: 105 }, (_, i) => ({ email: `user${i}@school.ke` }));

    await sendBulkEmails(recipients, 'Announcement', '<p>Hi</p>');

    // Should be called 105 times (once per recipient, all dispatched via the backend).
    expect(mockedBackendPost).toHaveBeenCalledTimes(105);
  });
});
