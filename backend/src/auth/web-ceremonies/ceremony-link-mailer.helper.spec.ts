import { EmailCeremonyLinkMailer } from './ceremony-link-mailer.helper';

const URL_RECOVERY =
  'https://portal.example.test/auth/recovery#token=' + 'A'.repeat(43);

function mailer(sendEmail: jest.Mock) {
  return new EmailCeremonyLinkMailer({ sendEmail } as never);
}

describe('ceremony link delivery through the one email operation', () => {
  it('sends the recovery link to the identity\u2019s own address, once', async () => {
    const sendEmail = jest
      .fn()
      .mockResolvedValue({ success: true, messageId: 'm-1' });
    await mailer(sendEmail).sendLink({
      to: 'person@example.test',
      purpose: 'RECOVERY',
      url: URL_RECOVERY,
    });
    expect(sendEmail).toHaveBeenCalledTimes(1);
    const message = sendEmail.mock.calls[0][0];
    expect(message).toMatchObject({
      to: 'person@example.test',
      subject: 'Reset your BrightPath password',
    });
    expect(message.text).toContain(URL_RECOVERY);
    // The token travels only inside the emailed URL.
    expect(JSON.stringify({ ...message, text: undefined })).not.toContain(
      'A'.repeat(43),
    );
  });

  it('names the setup purpose in the message it sends', async () => {
    const sendEmail = jest.fn().mockResolvedValue({ success: true });
    await mailer(sendEmail).sendLink({
      to: 'invitee@example.test',
      purpose: 'SETUP',
      url: 'https://portal.example.test/auth/setup#token=' + 'B'.repeat(43),
    });
    const message = sendEmail.mock.calls[0][0];
    expect(message.subject).toBe('Set your BrightPath password');
    expect(message.text).toContain('set the password');
  });

  it('reports a failed delivery without disclosing the provider text', async () => {
    const sendEmail = jest.fn().mockResolvedValue({
      success: false,
      error: 'resend: domain not verified',
    });
    const error = await mailer(sendEmail)
      .sendLink({
        to: 'p@example.test',
        purpose: 'RECOVERY',
        url: URL_RECOVERY,
      })
      .catch((e) => e as Error);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe('Ceremony link delivery failed');
    expect(error.message).not.toContain('resend');
    expect(error.message).not.toContain('domain');
  });
});
