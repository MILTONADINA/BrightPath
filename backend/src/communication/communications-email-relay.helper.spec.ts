import { ServiceUnavailableException } from '@nestjs/common';
import {
  EMAIL_SEND_FAILED,
  emailFailureCode,
  relayCommunicationEmail,
} from './communications-email-relay.helper';
import { EmailService } from './email/email.service';
import { SendEmailDto } from './dto/communications.dto';

/**
 * INV-SEC-005 — the `code` slot is copied VERBATIM into the client envelope by
 * HttpExceptionFilter (it is contractually a stable machine code), and the 503
 * status means the production redaction never fires. Provider error text must
 * therefore never be placed there.
 */
describe('relayCommunicationEmail failure code', () => {
  const dto = {
    recipient_id: '11111111-1111-4111-8111-111111111111',
    recipient_type: 'parent',
    subject: 'Hi',
    htmlContent: '<p>Hello</p>',
  } as SendEmailDto;
  const recipientEmail = 'canonical@school.test';

  const emailWith = (result: unknown) =>
    ({
      sendEmail: jest.fn().mockResolvedValue(result),
    }) as unknown as EmailService;

  it('never puts provider text in the code slot', async () => {
    const providerText =
      'API key is invalid for account acct_9F2 (domain brightpath.school not verified)';
    const email = emailWith({ success: false, error: providerText });

    const thrown = (await relayCommunicationEmail(
      email,
      recipientEmail,
      dto,
    ).catch((e: unknown) => e)) as ServiceUnavailableException;

    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    const body = thrown.getResponse() as { code: string; message: string };
    expect(body.code).toBe(EMAIL_SEND_FAILED);
    expect(body.code).not.toContain('API key');
    expect(body.code).not.toContain('acct_9F2');
    expect(JSON.stringify(body)).not.toContain(providerText);
  });

  it('preserves the stable codes clients branch on', async () => {
    for (const code of [
      'EMAIL_NOT_CONFIGURED',
      'EMAIL_PROVIDER_MISSING_MESSAGE_ID',
    ]) {
      const thrown = (await relayCommunicationEmail(
        emailWith({ success: false, error: code }),
        recipientEmail,
        dto,
      ).catch((e: unknown) => e)) as ServiceUnavailableException;
      expect((thrown.getResponse() as { code: string }).code).toBe(code);
    }
  });

  it('falls back to a stable code when the provider says nothing', () => {
    expect(emailFailureCode(undefined)).toBe(EMAIL_SEND_FAILED);
    expect(emailFailureCode('')).toBe(EMAIL_SEND_FAILED);
    expect(emailFailureCode('   ')).toBe(EMAIL_SEND_FAILED);
  });

  it('returns the message id on success', async () => {
    await expect(
      relayCommunicationEmail(
        emailWith({ success: true, messageId: 'm-1' }),
        recipientEmail,
        dto,
      ),
    ).resolves.toEqual({ success: true, messageId: 'm-1' });
  });

  it('sends only to the server-resolved address', async () => {
    const email = emailWith({ success: true, messageId: 'm-2' });
    await relayCommunicationEmail(email, recipientEmail, dto);
    expect(email.sendEmail).toHaveBeenCalledWith({
      to: recipientEmail,
      subject: 'Hi',
      html: '<p>Hello</p>',
      text: undefined,
    });
  });

  it('FR-025 strips unknown tags and attributes from the email html before the provider', async () => {
    const email = emailWith({ success: true, messageId: 'm-3' });
    await relayCommunicationEmail(email, recipientEmail, {
      ...dto,
      htmlContent:
        '<p onclick="x()">Hi <marquee>there</marquee><img src=x onerror=y></p>',
    } as SendEmailDto);
    expect(email.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ html: '<p>Hi there</p>' }),
    );
  });
});
