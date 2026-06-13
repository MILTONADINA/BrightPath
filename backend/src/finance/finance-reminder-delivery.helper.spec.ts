import * as nodemailer from 'nodemailer';
import { deliverInvoiceReminder } from './finance-reminder-delivery.helper';

jest.mock('nodemailer');
const mockedNodemailer = nodemailer as jest.Mocked<typeof nodemailer>;

describe('deliverInvoiceReminder (R16-06)', () => {
  const ORIGINAL_ENV = { ...process.env };
  let sendMail: jest.Mock;

  beforeEach(() => {
    sendMail = jest.fn().mockResolvedValue({ messageId: 'm-1' });
    (mockedNodemailer.createTransport as jest.Mock).mockReturnValue({
      sendMail,
    } as unknown as nodemailer.Transporter);
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    jest.clearAllMocks();
  });

  it('returns "queued" for sms/whatsapp/in_app (backend is NOT their provider) and never sends mail', async () => {
    for (const channel of ['sms', 'whatsapp', 'in_app']) {
      const out = await deliverInvoiceReminder({ channel });
      expect(out).toEqual({ status: 'queued' });
    }
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('email with no recipients => failed (no fabricated sent)', async () => {
    process.env.SMTP_HOST = 'smtp.example';
    const out = await deliverInvoiceReminder({ channel: 'email', emails: [] });
    expect(out.status).toBe('failed');
    expect(out.message).toContain('recipient');
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('email with recipients but no SMTP provider => failed (graceful, no send)', async () => {
    delete process.env.SMTP_HOST;
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: ['a@example.com'],
    });
    expect(out.status).toBe('failed');
    expect(out.message).toContain('not configured');
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('email with a configured provider sends and returns "sent"', async () => {
    process.env.SMTP_HOST = 'smtp.example';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_USER = 'u';
    process.env.SMTP_PASS = 'p';
    process.env.MAIL_FROM = 'fees@brightpath.africa';
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: ['parent@example.com'],
      subject: 'Reminder: INV-1',
      message: 'You owe 100',
    });
    expect(out).toEqual({ status: 'sent' });
    expect(mockedNodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.example',
        port: 465,
        secure: true,
      }),
    );
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'fees@brightpath.africa',
        to: ['parent@example.com'],
        subject: 'Reminder: INV-1',
        text: 'You owe 100',
      }),
    );
  });

  it('email send failure => failed with the provider error surfaced', async () => {
    process.env.SMTP_HOST = 'smtp.example';
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_USER;
    sendMail.mockRejectedValueOnce(new Error('smtp 550'));
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: ['a@example.com'],
    });
    expect(out.status).toBe('failed');
    expect(out.message).toBe('smtp 550');
  });

  it('email uses safe subject/message defaults when omitted', async () => {
    process.env.SMTP_HOST = 'smtp.example';
    delete process.env.SMTP_USER;
    delete process.env.MAIL_FROM;
    delete process.env.EMAIL_FROM;
    const out = await deliverInvoiceReminder({
      channel: 'email',
      emails: ['a@example.com'],
    });
    expect(out).toEqual({ status: 'sent' });
    const arg = sendMail.mock.calls[0][0];
    expect(arg.from).toBe('no-reply@brightpath.africa');
    expect(typeof arg.subject).toBe('string');
    expect(typeof arg.text).toBe('string');
    // No SMTP_USER => auth omitted (undefined), default port 587 (secure false).
    expect(mockedNodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ port: 587, secure: false, auth: undefined }),
    );
  });
});
