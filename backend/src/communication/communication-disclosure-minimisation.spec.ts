// INV-VERIFY-024-CLASS: Enumerates every communication, notification and messages source and asserts none discloses a forbidden field.
import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { relayCommunicationEmail } from './communications-email-relay.helper';
import { EmailService } from './email/email.service';
import { EmailTemplatesService } from './email/email-templates.service';
import { EmailSenderService } from './email/email-sender.service';
import { SendEmailDto } from './dto/communications.dto';
import { SmsService } from './sms/sms.service';
import { SmsSenderService } from './sms/sms-sender.service';
import { SmsRecipientsService } from './sms/sms-recipients.service';
import { createSmsDispatchContext } from './sms/sms-dispatch-governance.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { findSensitivePreviewCategories } from './communication-preview-minimisation.helper';

/**
 * features/feature-09-communication-moderation.md — communication disclosure,
 * minimisation and telemetry boundary rows FR-002, FR-017 and FR-018.
 * Each test drives the real service or relay entry point the controller uses.
 */

const emailDto = (overrides: Partial<SendEmailDto>): SendEmailDto =>
  ({
    recipient_id: '11111111-1111-4111-8111-111111111111',
    recipient_type: 'parent',
    subject: 'Hi',
    htmlContent: '<p>Hello</p>',
    ...overrides,
  }) as SendEmailDto;

describe('FR-002 BP-COMMS-EMAIL-DISCLOSURE-AC-001 email preview minimisation', () => {
  async function emailMock() {
    const sendEmail = jest
      .fn()
      .mockResolvedValue({ success: true, messageId: 'm-1' });
    const moduleRef = await Test.createTestingModule({
      providers: [{ provide: EmailService, useValue: { sendEmail } }],
    }).compile();
    return { email: moduleRef.get(EmailService), sendEmail };
  }

  it('refuses a forwardable subject that names a debt before any provider effect', async () => {
    const { email, sendEmail } = await emailMock();
    const thrown = await relayCommunicationEmail(
      email,
      'parent@school.test',
      emailDto({ subject: 'Ama: school fee balance overdue' }),
    ).catch((e: unknown) => e);
    expect(thrown).toBeInstanceOf(BadRequestException);
    const body = (thrown as BadRequestException).getResponse() as {
      code: string;
      categories: string[];
    };
    expect(body.code).toBe('EMAIL_PREVIEW_SENSITIVE_DETAIL');
    expect(body.categories).toEqual(['debt']);
    expect(JSON.stringify(body)).not.toContain('Ama');
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('refuses sensitive detail in the leading body text when the subject is neutral', async () => {
    const { email, sendEmail } = await emailMock();
    await expect(
      relayCommunicationEmail(
        email,
        'parent@school.test',
        emailDto({
          subject: 'Update',
          htmlContent:
            '<p>Your child was absent because of a medical appointment</p>',
        }),
      ),
    ).rejects.toThrow(BadRequestException);
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it('keeps sending a neutral preview and reports no sensitive categories', async () => {
    const { email, sendEmail } = await emailMock();
    await expect(
      relayCommunicationEmail(email, 'parent@school.test', emailDto({})),
    ).resolves.toEqual({ success: true, messageId: 'm-1' });
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(findSensitivePreviewCategories('Hi\nHello')).toEqual([]);
  });
});

describe('FR-017 BP-COMMS-SMS-DISCLOSURE-AC-001 SMS preview minimisation', () => {
  async function smsModule() {
    const sendSms = jest.fn().mockResolvedValue([{ success: true }]);
    const recipientsMock = {
      getAllParentPhones: jest.fn().mockResolvedValue([]),
    };
    const moduleRef = await Test.createTestingModule({
      providers: [
        SmsService,
        { provide: SmsSenderService, useValue: { sendSms } },
        { provide: SmsRecipientsService, useValue: recipientsMock },
      ],
    }).compile();
    return {
      sms: moduleRef.get(SmsService),
      sendSms,
      recipientsMock,
    };
  }

  // features/feature-09 FR-023: a route-originated direct send is refused outright,
  // so the minimisation boundary is exercised on the remaining direct producer, a
  // durable system notification (the OTP ceremony is the documented exemption).
  const systemContext = createSmsDispatchContext({
    actorId: 'system:notification',
    actorKind: 'system_notification',
    audience: 'send',
  });

  it.each([
    ['debt', 'Reminder: outstanding fees of 450 are due'],
    ['absence', 'Your daughter was absent yesterday'],
    ['health', 'Asthma review at the clinic on Monday'],
    ['conduct', 'Suspension notice for Kofi'],
    ['credential', 'Your portal password is 4412'],
  ])(
    'refuses a %s detail before the provider is called',
    async (category, message) => {
      const { sms, sendSms } = await smsModule();
      const thrown = await sms
        .sendSms(
          [{ phone: '+254700000000' }],
          message,
          undefined,
          't-1',
          systemContext,
        )
        .catch((e: unknown) => e);
      expect(thrown).toBeInstanceOf(BadRequestException);
      const body = (thrown as BadRequestException).getResponse() as {
        code: string;
        categories: string[];
      };
      expect(body.code).toBe('SMS_PREVIEW_SENSITIVE_DETAIL');
      expect(body.categories).toContain(category);
      expect(JSON.stringify(body)).not.toContain(message);
      expect(sendSms).not.toHaveBeenCalled();
    },
  );

  it('refuses a sensitive broadcast before recipients are resolved', async () => {
    // FR-023: the legacy bulk path is refused outright (bulk SMS is accepted only
    // through the outbox), so no sensitive broadcast body reaches recipient lookup.
    const { sms, sendSms, recipientsMock } = await smsModule();
    await expect(sms.sendBulkSms()).rejects.toMatchObject({
      code: ErrorCode.SMS_BULK_OUTBOX_REQUIRED,
    });
    expect(recipientsMock.getAllParentPhones).not.toHaveBeenCalled();
    expect(sendSms).not.toHaveBeenCalled();
  });

  it('keeps the OTP ceremony sending its code (actorKind otp is exempt)', async () => {
    const { sms, sendSms } = await smsModule();
    const otpContext = createSmsDispatchContext({
      actorId: 'otp:user:1',
      actorKind: 'otp',
      audience: 'send',
    });
    await expect(
      sms.sendSms(
        [{ phone: '+254700000000' }],
        'Your verification code is 123456',
        undefined,
        't-1',
        otpContext,
      ),
    ).resolves.toEqual([{ success: true }]);
    expect(sendSms).toHaveBeenCalledTimes(1);
  });

  it('sends a minimal template with no sensitive detail', async () => {
    const { sms, sendSms } = await smsModule();
    await expect(
      sms.sendSms(
        [{ phone: '+254700000000' }],
        'Please call the school office today',
        undefined,
        't-1',
        systemContext,
      ),
    ).resolves.toEqual([{ success: true }]);
    expect(sendSms).toHaveBeenCalledTimes(1);
  });

  it('FR-025 strips unknown markup from an SMS body before the provider', async () => {
    const { sms, sendSms } = await smsModule();
    await sms.sendSms(
      [{ phone: '+254****0000' }],
      '<b>Reminder</b>: <a href="https://evil.example">open the notice</a>',
      undefined,
      't-1',
      systemContext,
    );
    expect(sendSms).toHaveBeenCalledWith(
      [{ phone: '+254****0000' }],
      'Reminder: open the notice',
      undefined,
      't-1',
      systemContext,
    );
  });
});

describe('FR-018 BP-COMMS-TELEMETRY-BOUNDARY-AC-001 telemetry boundary', () => {
  const forbidden =
    /<img\b|<iframe\b|<script\b|sendBeacon|tracking pixel|1x1|risk_alerts|risk_score|riskScore|engagement_level|sentiment|non_?response|link_?(open|click)|opened_at|open_pixel|navigator\.userAgent|analytics\/(engagement|analytics-risk|risk)/i;

  function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return sourceFiles(path);
      return name.endsWith('.ts') && !name.endsWith('.spec.ts') ? [path] : [];
    });
  }

  it('renders no pixel, script or frame in outbound email templates', async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        EmailTemplatesService,
        { provide: EmailSenderService, useValue: { sendEmail: jest.fn() } },
      ],
    }).compile();
    const templates = moduleRef.get(EmailTemplatesService);
    const html = templates.renderTemplate('default', {
      title: 'Term report',
      content: 'Your report is ready',
    });
    expect(html).not.toMatch(/<img\b|<iframe\b|<script\b/i);
    expect(html).not.toMatch(/<link\b[^>]*rel=["']?preload/i);
  });

  it('has no tracking collector or risk-label dependency in communication, notification and messages code', () => {
    const roots = [
      join(__dirname),
      join(__dirname, '..', 'notifications'),
      join(__dirname, '..', 'messages'),
    ];
    const offenders = roots
      .flatMap((root) => sourceFiles(root))
      .filter((file) => forbidden.test(readFileSync(file, 'utf8')))
      .map((file) => file.split('/src/')[1]);
    expect(offenders).toEqual([]);
  });
});
