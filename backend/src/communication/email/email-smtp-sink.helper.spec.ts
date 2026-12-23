import * as nodemailer from 'nodemailer';
import {
  MAIL_SINK_ENABLED_ENV,
  assertMailSinkAdmitted,
  deliverToSmtpSink,
  smtpSinkConfig,
} from './email-smtp-sink.helper';
import { EmailSenderService } from './email-sender.service';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.MAIL_FROM = 'sender@example.test';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));
const createTransport: jest.Mock = nodemailer.createTransport as never;

const LOCAL = {
  NODE_ENV: 'development',
  [MAIL_SINK_ENABLED_ENV]: 'true',
  SMTP_HOST: 'smtp-sink',
  SMTP_PORT: '1025',
  SMTP_USER: '',
  SMTP_PASS: '',
};

describe('local SMTP sink (LB-17 email operation)', () => {
  afterEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  describe('admission', () => {
    it('is off unless MAIL_SINK_ENABLED is exactly true', () => {
      expect(
        smtpSinkConfig({ ...LOCAL, [MAIL_SINK_ENABLED_ENV]: undefined }),
      ).toBeNull();
      expect(
        smtpSinkConfig({ ...LOCAL, [MAIL_SINK_ENABLED_ENV]: '' }),
      ).toBeNull();
      expect(
        smtpSinkConfig({ ...LOCAL, [MAIL_SINK_ENABLED_ENV]: 'yes' }),
      ).toBeNull();
    });

    it('refuses to boot with it enabled in a release-restricted runtime', () => {
      expect(() => assertMailSinkAdmitted(LOCAL)).not.toThrow();
      for (const restricted of [
        { ...LOCAL, NODE_ENV: 'production' },
        { ...LOCAL, NODE_ENV: '' },
        { ...LOCAL, VERCEL: '1' },
        { ...LOCAL, VERCEL_ENV: 'production' },
      ]) {
        expect(() => assertMailSinkAdmitted(restricted)).toThrow(
          'The local mail sink is forbidden in a release-restricted runtime',
        );
        // Belt and braces: even without the boot guard, no send is configured.
        expect(smtpSinkConfig(restricted)).toBeNull();
      }
    });

    it('needs a bounded host and port from the settings that already exist', () => {
      expect(smtpSinkConfig(LOCAL)).toEqual({
        host: 'smtp-sink',
        port: 1025,
        secure: false,
      });
      expect(smtpSinkConfig({ ...LOCAL, SMTP_PORT: '465' })).toMatchObject({
        secure: true,
      });
      expect(smtpSinkConfig({ ...LOCAL, SMTP_HOST: 'not a host' })).toBeNull();
      expect(
        smtpSinkConfig({ ...LOCAL, SMTP_HOST: 'h'.repeat(254) }),
      ).toBeNull();
      expect(smtpSinkConfig({ ...LOCAL, SMTP_HOST: '' })).toBeNull();
      expect(smtpSinkConfig({ ...LOCAL, SMTP_PORT: '0' })).toBeNull();
      expect(smtpSinkConfig({ ...LOCAL, SMTP_PORT: '65536' })).toBeNull();
      expect(smtpSinkConfig({ ...LOCAL, SMTP_PORT: 'smtp' })).toBeNull();
    });

    it('presents a configured user only, so a stray password never authenticates', () => {
      expect(
        smtpSinkConfig({ ...LOCAL, SMTP_PASS: 'stray' }),
      ).not.toHaveProperty('user');
      expect(
        smtpSinkConfig({ ...LOCAL, SMTP_USER: 'u', SMTP_PASS: 'p' }),
      ).toMatchObject({
        user: 'u',
        pass: 'p',
      });
    });
  });

  describe('delivery', () => {
    it('hands the message to nodemailer without logging it', async () => {
      const sendMail = jest.fn().mockResolvedValue({ messageId: '<id@local>' });
      const close = jest.fn();
      createTransport.mockReturnValue({ sendMail, close });
      const config = smtpSinkConfig(LOCAL)!;
      await expect(
        deliverToSmtpSink(config, {
          from: 'BrightPath <noreply@bp.test>',
          to: 'person@example.test',
          subject: 'Reset your BrightPath password',
          text: 'body',
        }),
      ).resolves.toEqual({ messageId: '<id@local>' });
      expect(createTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          host: 'smtp-sink',
          port: 1025,
          secure: false,
        }),
      );
      expect(sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          from: 'BrightPath <noreply@bp.test>',
          to: 'person@example.test',
          text: 'body',
        }),
      );
      expect(close).toHaveBeenCalled();
    });

    it('sends the supplied effect id as the Message-ID, and none otherwise', async () => {
      const sendMail = jest.fn().mockResolvedValue({});
      createTransport.mockReturnValue({ sendMail, close: jest.fn() });
      const config = smtpSinkConfig(LOCAL)!;
      const effect = '22222222-2222-4222-8222-222222222222';
      await deliverToSmtpSink(
        config,
        { to: 'p@example.test', subject: 's', text: 't' },
        effect,
      );
      expect(sendMail).toHaveBeenLastCalledWith(
        expect.objectContaining({
          messageId: `<${effect}@brightpath.invalid>`,
        }),
      );
      await deliverToSmtpSink(config, {
        to: 'p@example.test',
        subject: 's',
        text: 't',
      });
      expect(sendMail.mock.calls[1]?.[0]).not.toHaveProperty('messageId');
    });

    it('passes AUTH only when a user is configured and tolerates a missing message id', async () => {
      const sendMail = jest.fn().mockResolvedValue({});
      createTransport.mockReturnValue({ sendMail, close: jest.fn() });
      const config = smtpSinkConfig({
        ...LOCAL,
        SMTP_USER: 'u',
        SMTP_PASS: 'p',
      })!;
      await expect(
        deliverToSmtpSink(config, {
          to: 'p@example.test',
          subject: 's',
          text: 't',
        }),
      ).resolves.toEqual({});
      expect(createTransport).toHaveBeenCalledWith(
        expect.objectContaining({ auth: { user: 'u', pass: 'p' } }),
      );
    });
  });

  describe('EmailSenderService in an explicit development runtime', () => {
    const sender = () => new EmailSenderService({} as never, undefined);

    it('delivers through the sink instead of simulating when it is enabled', async () => {
      const saved = { ...process.env };
      Object.assign(process.env, LOCAL);
      try {
        createTransport.mockReturnValue({
          sendMail: jest.fn().mockResolvedValue({ messageId: '<sink@local>' }),
          close: jest.fn(),
        });
        const log = jest.spyOn(sender().logger, 'log');
        await expect(
          sender().sendEmail({
            to: 'p@example.test',
            subject: 's',
            text: 'link',
          }),
        ).resolves.toEqual({ success: true, messageId: '<sink@local>' });
        expect(log).not.toHaveBeenCalled();
      } finally {
        process.env = saved;
      }
    });

    it('reports non-delivery, without provider text, when the sink refuses', async () => {
      const saved = { ...process.env };
      Object.assign(process.env, LOCAL);
      try {
        createTransport.mockReturnValue({
          sendMail: jest.fn().mockRejectedValue(new Error('mailpit said no')),
          close: jest.fn(),
        });
        await expect(
          sender().sendEmail({
            to: 'p@example.test',
            subject: 's',
            text: 'link',
          }),
        ).resolves.toEqual({ success: false, error: 'EMAIL_SINK_UNAVAILABLE' });
      } finally {
        process.env = saved;
      }
    });
  });
});
