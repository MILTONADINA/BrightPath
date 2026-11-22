import { EmailCeremonyLinkMailer } from './ceremony-link-mailer.helper';
import { SystemEmailLinkCustody } from '../../communication/email/system-email/system-email-link-custody.helper';

const URL_RECOVERY =
  'https://portal.example.test/auth/recovery#token=' + 'A'.repeat(43);
const URL_SETUP =
  'https://portal.example.test/auth/setup#token=' + 'B'.repeat(43);
const RECOVERY_ISSUANCE = '3f1c0a9e-1b2c-4d5e-8f90-112233445566';
const SETUP_ISSUANCE = '5b3c1d0f-2a4b-4c5d-9e6f-001122334455';

function mailer(sendEmail: jest.Mock, custody = new SystemEmailLinkCustody()) {
  return new EmailCeremonyLinkMailer({ sendEmail } as never, custody);
}

describe('ceremony link delivery through the one email operation', () => {
  it('sends the recovery link to the identity’s own address, once', async () => {
    const sendEmail = jest
      .fn()
      .mockResolvedValue({ success: true, messageId: 'm-1' });
    await mailer(sendEmail).sendLink({
      to: 'person@example.test',
      purpose: 'RECOVERY',
      url: URL_RECOVERY,
      issuanceId: RECOVERY_ISSUANCE,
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

  it('sends recovery under the exact system-email context', async () => {
    const sendEmail = jest.fn().mockResolvedValue({ success: true });
    const custody = new SystemEmailLinkCustody();
    const hold = jest.spyOn(custody, 'hold');
    const release = jest.spyOn(custody, 'release');
    await mailer(sendEmail, custody).sendLink({
      to: 'person@example.test',
      purpose: 'RECOVERY',
      url: URL_RECOVERY,
      issuanceId: RECOVERY_ISSUANCE,
    });
    // The resolver's only source is the durable issuance id, never caller scope.
    expect(sendEmail.mock.calls[0][1]).toEqual({
      kind: 'system',
      purpose: 'PASSWORD_RECOVERY_LINK',
      issuanceId: RECOVERY_ISSUANCE,
    });
    expect(hold).toHaveBeenCalledWith(RECOVERY_ISSUANCE, URL_RECOVERY);
    // The held bearer link never outlives the delivery call.
    expect(release).toHaveBeenCalledWith(RECOVERY_ISSUANCE);
    expect(custody.take(RECOVERY_ISSUANCE)).toBeNull();
  });

  it('sends the setup link under its own system context and message', async () => {
    const sendEmail = jest.fn().mockResolvedValue({ success: true });
    const custody = new SystemEmailLinkCustody();
    await mailer(sendEmail, custody).sendLink({
      to: 'invitee@example.test',
      purpose: 'SETUP',
      url: URL_SETUP,
      issuanceId: SETUP_ISSUANCE,
    });
    const message = sendEmail.mock.calls[0][0];
    expect(message.subject).toBe('Set your BrightPath password');
    expect(message.text).toContain('set the password');
    expect(message.text).toContain(URL_SETUP);
    expect(sendEmail.mock.calls[0][1]).toEqual({
      kind: 'system',
      purpose: 'ACCOUNT_SETUP_LINK',
      issuanceId: SETUP_ISSUANCE,
    });
    expect(custody.take(SETUP_ISSUANCE)).toBeNull();
  });

  it('never sends a ceremony link without a durable issuance anchor', async () => {
    const sendEmail = jest.fn().mockResolvedValue({ success: true });
    await expect(
      mailer(sendEmail).sendLink({
        to: 'p@example.test',
        purpose: 'SETUP',
        url: URL_SETUP,
        issuanceId: 'link-1',
      }),
    ).rejects.toThrow('SYSTEM_EMAIL_CUSTODY_DENIED');
    expect(sendEmail).not.toHaveBeenCalled();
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
        issuanceId: RECOVERY_ISSUANCE,
      })
      .catch((e) => e as Error);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe('Ceremony link delivery failed');
    expect(error.message).not.toContain('resend');
    expect(error.message).not.toContain('domain');
  });

  it('releases the held link even when the operation reports non-delivery', async () => {
    const sendEmail = jest.fn().mockResolvedValue({ success: false });
    const custody = new SystemEmailLinkCustody();
    await expect(
      mailer(sendEmail, custody).sendLink({
        to: 'p@example.test',
        purpose: 'RECOVERY',
        url: URL_RECOVERY,
        issuanceId: RECOVERY_ISSUANCE,
      }),
    ).rejects.toThrow('Ceremony link delivery failed');
    expect(custody.take(RECOVERY_ISSUANCE)).toBeNull();
  });

  it('refuses a link that is not exactly the issued https URL', async () => {
    const sendEmail = jest.fn().mockResolvedValue({ success: true });
    const custody = new SystemEmailLinkCustody();
    await expect(
      mailer(sendEmail, custody).sendLink({
        to: 'p@example.test',
        purpose: 'RECOVERY',
        url: 'http://portal.example.test/auth/recovery#token=x',
        issuanceId: RECOVERY_ISSUANCE,
      }),
    ).rejects.toThrow('SYSTEM_EMAIL_CUSTODY_DENIED');
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
