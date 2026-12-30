// INV-VERIFY-024-CLASS: Enumerates every communication, notification and messages source and asserts none records non-response as a risk label.
import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { minimumWakeData } from '../common/custody/push-wake-hint.helper';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { relayCommunicationEmail } from './communications-email-relay.helper';
import { findSensitivePreviewCategories } from './communication-preview-minimisation.helper';
import { SendEmailDto } from './dto/communications.dto';
import { EmailService } from './email/email.service';
import { EmailTemplatesService } from './email/email-templates.service';
import { EmailSenderService } from './email/email-sender.service';
import { SmsService } from './sms/sms.service';
import { SmsSenderService } from './sms/sms-sender.service';
import { SmsRecipientsService } from './sms/sms-recipients.service';
import { createSmsDispatchContext } from './sms/sms-dispatch-governance.helper';
import {
  DisabledWhatsAppDispatchAdapter,
  WHATSAPP_DISPATCH_DISABLED,
} from './whatsapp/whatsapp-dispatch.adapter';
import { NotificationPushService } from '../notifications/notification-push.service';
import { NotificationPushAdmission } from '../notifications/notification-push-admission.helper';
import { NotificationDeviceTokensService } from '../notifications/notification-device-tokens.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  PUSH_WAKE_HINT_BODY,
  PUSH_WAKE_HINT_TITLE,
  pushWakeHint,
  pushWakeHintPreviewText,
} from './voice/push-wake-hint.helper';
import { VoiceContactModule } from './voice/voice-contact.module';
import { VoiceContactService } from './voice/voice-contact.service';
import {
  VOICE_CALL_CAPABILITY,
  VOICE_CHANNEL_DISABLED,
  VOICE_RELATIONSHIP_NOT_CURRENT,
} from './voice/voice-contact.constants';

const mockSendEachForMulticast = jest.fn();
jest.mock('firebase-admin', () => ({
  apps: [],
  messaging: () => ({ sendEachForMulticast: mockSendEachForMulticast }),
}));

/**
 * features/feature-09 US-09.5 — independent test: "Send a message containing
 * debt, absence reason and health detail to SMS, email and push; previews omit
 * them even when the sender supplied them; a non-response creates no risk
 * label." Plus the story's WhatsApp custody and voice clauses. Written, not run,
 * per the 2026-11-10 owner order.
 *
 * Expected red until wiring: the push case drives the real
 * NotificationPushService, which still copies title/message/data into the FCM
 * payload. The fix is pushWakeHint (voice/push-wake-hint.helper.ts); the
 * integrator applies .git/p5-stage/g4-disclosure-voice/wiring.md section 3.
 */

const SENSITIVE_MESSAGE =
  'Ama has outstanding fees of 4,500, was absent on Monday and her asthma medication is due';
const SENSITIVE_CATEGORIES = ['debt', 'absence', 'health'];

describe('US-09.5', () => {
  it('the fixture really carries debt, absence reason and health detail', () => {
    expect(findSensitivePreviewCategories(SENSITIVE_MESSAGE)).toEqual(
      expect.arrayContaining(SENSITIVE_CATEGORIES),
    );
  });

  describe('SMS preview (FR-017)', () => {
    it('refuses the message before the provider, naming categories but not the text', async () => {
      const sendSms = jest.fn().mockResolvedValue([{ success: true }]);
      const moduleRef = await Test.createTestingModule({
        providers: [
          SmsService,
          { provide: SmsSenderService, useValue: { sendSms } },
          {
            provide: SmsRecipientsService,
            useValue: { getAllParentPhones: jest.fn() },
          },
        ],
      }).compile();
      const thrown = await moduleRef
        .get(SmsService)
        .sendSms(
          [{ phone: '+254700000000' }],
          SENSITIVE_MESSAGE,
          undefined,
          't-1',
          // FR-023 refuses route-originated direct sends outright; the preview
          // boundary is proved on the remaining direct producer, a system notification.
          createSmsDispatchContext({
            actorId: 'system:notification',
            actorKind: 'system_notification',
            audience: 'send',
          }),
        )
        .catch((e: unknown) => e);
      expect(thrown).toBeInstanceOf(BadRequestException);
      const body = (thrown as BadRequestException).getResponse() as {
        code: string;
        categories: string[];
      };
      expect(body.code).toBe('SMS_PREVIEW_SENSITIVE_DETAIL');
      expect(body.categories).toEqual(
        expect.arrayContaining(SENSITIVE_CATEGORIES),
      );
      expect(JSON.stringify(body)).not.toContain('Ama');
      expect(sendSms).not.toHaveBeenCalled();
    });
  });

  describe('email preview (FR-002)', () => {
    it('refuses the message when only the opening body carries the detail', async () => {
      const sendEmail = jest.fn().mockResolvedValue({ success: true });
      const dto = {
        recipient_id: '11111111-1111-4111-8111-111111111111',
        recipient_type: 'parent',
        subject: 'Update from school',
        htmlContent: `<p>${SENSITIVE_MESSAGE}</p>`,
      } as SendEmailDto;
      const thrown = await relayCommunicationEmail(
        { sendEmail } as unknown as EmailService,
        'parent@school.test',
        dto,
      ).catch((e: unknown) => e);
      expect(thrown).toBeInstanceOf(BadRequestException);
      const body = (thrown as BadRequestException).getResponse() as {
        code: string;
        categories: string[];
      };
      expect(body.code).toBe('EMAIL_PREVIEW_SENSITIVE_DETAIL');
      expect(body.categories).toEqual(
        expect.arrayContaining(SENSITIVE_CATEGORIES),
      );
      expect(JSON.stringify(body)).not.toContain('asthma');
      expect(sendEmail).not.toHaveBeenCalled();
    });
  });

  describe('push preview (BLUEPRINT 10.4: generic opaque wake hint)', () => {
    const notification = {
      id: 'n-1',
      tenantId: 'tenant-1',
      userId: 'user-1',
      title: 'Fees overdue for Ama',
      message: SENSITIVE_MESSAGE,
      type: 'warning' as const,
      category: 'fee' as const,
      channels: ['push' as const],
      data: { balance: '4500', reason: 'asthma' },
      read: false,
      createdAt: new Date(),
    };

    it('the wake hint carries no sender-supplied text and only the opaque id', () => {
      const hint = pushWakeHint(notification);
      const preview = pushWakeHintPreviewText(hint);
      expect(findSensitivePreviewCategories(preview)).toEqual([]);
      expect(preview).not.toContain('Ama');
      expect(hint.data).toEqual({ notificationId: 'n-1' });
      expect(hint.notification).toEqual({
        title: PUSH_WAKE_HINT_TITLE,
        body: PUSH_WAKE_HINT_BODY,
      });
    });

    it('the delivered FCM payload is the wake hint even when the sender supplied detail', async () => {
      mockSendEachForMulticast.mockResolvedValue({
        successCount: 1,
        failureCount: 0,
        responses: [{ success: true }],
      });
      const moduleRef = await Test.createTestingModule({
        providers: [
          NotificationPushService,
          {
            provide: NotificationPushAdmission,
            useValue: { admit: jest.fn().mockResolvedValue(true) },
          },
          { provide: ConfigService, useValue: { get: () => undefined } },
          {
            provide: NotificationDeviceTokensService,
            useValue: {
              getDeviceTokens: jest.fn().mockResolvedValue(['token-1']),
              removeDeviceTokens: jest.fn(),
            },
          },
        ],
      }).compile();
      const push = moduleRef.get(NotificationPushService);
      push.fcmEnabled = true;
      await push.sendPushNotification(notification);
      const payload = mockSendEachForMulticast.mock.calls[0][0] as {
        notification?: { title: string; body: string };
        data: Record<string, string>;
      };
      // Feature 26 FR-027 (BP-PUSH-WAKE-001) tightened the wake hint: no visible
      // title or body leaves at all, only the minimum wake data.
      expect(payload.notification).toBeUndefined();
      expect(findSensitivePreviewCategories(JSON.stringify(payload))).toEqual(
        [],
      );
      expect(JSON.stringify(payload)).not.toContain('Ama');
      expect(JSON.stringify(payload)).not.toContain('asthma');
      expect(JSON.stringify(payload)).not.toContain('tenant-1');
      expect(payload.data).toEqual(minimumWakeData('fee', 'n-1'));
    });
  });

  describe('telemetry boundary (FR-018)', () => {
    const riskLabel =
      /risk_label|riskLabel|risk_score|riskScore|at_risk|atRisk|risk_alerts|engagement_level|non_?response|link_?(open|click)|opened_at|open_pixel|sentiment/i;

    function sourceFiles(dir: string): string[] {
      return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return sourceFiles(path);
        return name.endsWith('.ts') && !name.endsWith('.spec.ts') ? [path] : [];
      });
    }

    it('no communication, notification or messages code records non-response or link opening as a risk label', () => {
      const offenders = [
        __dirname,
        join(__dirname, '..', 'notifications'),
        join(__dirname, '..', 'messages'),
      ]
        .flatMap((root) => sourceFiles(root))
        .filter((file) => riskLabel.test(readFileSync(file, 'utf8')))
        .map((file) => file.split('/src/')[1]);
      expect(offenders).toEqual([]);
    });

    it('a rendered email carries no pixel, script or frame that could observe an open', async () => {
      const moduleRef = await Test.createTestingModule({
        providers: [
          EmailTemplatesService,
          { provide: EmailSenderService, useValue: { sendEmail: jest.fn() } },
        ],
      }).compile();
      const html = moduleRef
        .get(EmailTemplatesService)
        .renderTemplate('default', {
          title: 'Notice',
          content: 'Please read the attached notice',
        });
      expect(html).not.toMatch(/<img\b|<iframe\b|<script\b|sendBeacon/i);
    });
  });

  describe('WhatsApp custody (FR-021)', () => {
    it.each([
      ['no approved account', null],
      ['an ordinary staff account', 'personal:+254711000001'],
      ['an unofficial group', 'group:form-2-parents'],
    ])(
      'refuses dispatch from %s and reveals no member number',
      async (_l, accountId) => {
        const thrown = await new DisabledWhatsAppDispatchAdapter()
          .dispatch({
            tenantId: 'tenant-1',
            communicationId: 'comm-1',
            accountId,
            recipientCount: 3,
          })
          .catch((e: unknown) => e);
        expect(thrown).toBeInstanceOf(ServiceUnavailableException);
        const body = (thrown as ServiceUnavailableException).getResponse();
        expect(body).toMatchObject({ code: WHATSAPP_DISPATCH_DISABLED });
        expect(JSON.stringify(body)).not.toMatch(/\+?\d{7,}/);
      },
    );
  });

  describe('voice contact (FR-020)', () => {
    it('reveals no number after the guardian relationship is revoked', async () => {
      const prisma = {
        students: { findFirst: jest.fn().mockResolvedValue({ id: 'l-1' }) },
        comm_recipient_relationships: {
          findFirst: jest.fn().mockResolvedValue(null),
        },
        guardians: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ phone_primary: '+254700999888' }),
        },
      };
      const adapter = { placeCall: jest.fn(), startRecording: jest.fn() };
      const service = new VoiceContactService(
        prisma as unknown as PrismaService,
        {
          current: () =>
            Promise.resolve({
              providerProfileId: 'voice-sandbox-01',
              callPurposes: ['guardian_messaging'] as const,
              recordingAdmitted: false,
            }),
        },
        {
          isGranted: ({ capability }) =>
            Promise.resolve(capability === VOICE_CALL_CAPABILITY),
        },
        adapter,
      );
      const thrown = await service
        .requestCall(
          {
            tenantId: 'tenant-1',
            actorId: 'staff-1',
            organizationScope: { tenantWide: false, organizationIds: ['s-1'] },
          },
          {
            intentId: 'i-1',
            organizationId: 's-1',
            learnerRef: 'l-1',
            guardianRef: 'g-1',
            purpose: 'guardian_messaging',
          },
        )
        .catch((e: unknown) => e);
      const body = (thrown as { getResponse(): unknown }).getResponse();
      expect(body).toMatchObject({ code: VOICE_RELATIONSHIP_NOT_CURRENT });
      expect(JSON.stringify(body)).not.toContain('254700999888');
      expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
      expect(adapter.placeCall).not.toHaveBeenCalled();
    });
  });
});

describe('FR-020', () => {
  it('the shipped voice bindings refuse every call: no admitted provider, no grant', async () => {
    const prisma = {
      students: { findFirst: jest.fn() },
      comm_recipient_relationships: { findFirst: jest.fn() },
      guardians: { findFirst: jest.fn() },
    };
    const moduleRef = await Test.createTestingModule({
      imports: [VoiceContactModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    const thrown = await moduleRef
      .get(VoiceContactService)
      .requestCall(
        {
          tenantId: 't',
          actorId: 'a',
          organizationScope: { tenantWide: true, organizationIds: [] },
        },
        {
          intentId: 'i',
          organizationId: 's',
          learnerRef: 'l',
          guardianRef: 'g',
          purpose: 'emergency_contact',
        },
      )
      .catch((e: unknown) => e);
    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    expect((thrown as ServiceUnavailableException).getResponse()).toMatchObject(
      {
        code: VOICE_CHANNEL_DISABLED,
      },
    );
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
    expect(prisma.guardians.findFirst).not.toHaveBeenCalled();
  });
});
