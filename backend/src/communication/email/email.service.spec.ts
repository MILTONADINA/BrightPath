import { Test, TestingModule } from '@nestjs/testing';
import { EmailService } from './email.service';
import { EmailSenderService } from './email-sender.service';
import { EmailTemplatesService } from './email-templates.service';
import { PrismaService } from '../../prisma/prisma.service';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.MAIL_FROM = 'sender@example.test';

const T = '11111111-1111-4111-8111-111111111111';
const O = '22222222-2222-4222-8222-222222222222';
const ACTOR = '66666666-6666-4666-8666-666666666666';
const INTENT = '33333333-3333-4333-8333-333333333333';

describe('EmailService', () => {
  let service: EmailService;
  let sender: EmailSenderService;
  const ORIGINAL_ENV = { ...process.env };
  const mockPrismaService = { broadcast_logs: { create: jest.fn() } };

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailService,
        EmailSenderService,
        EmailTemplatesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();
    service = module.get(EmailService);
    sender = module.get(EmailSenderService);
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    jest.clearAllMocks();
  });

  describe('sendEmail', () => {
    it('delegates to the sender with the effect context unchanged', async () => {
      const spy = jest
        .spyOn(sender, 'sendEmail')
        .mockResolvedValue({ success: true, messageId: 'm' });
      const effect = {
        scope: { tenantId: T, organizationId: O, actorId: ACTOR },
        intentId: INTENT,
      };
      const options = { to: 'a@x.test', subject: 's', html: 'x' };
      await expect(service.sendEmail(options, effect)).resolves.toEqual({
        success: true,
        messageId: 'm',
      });
      expect(spy).toHaveBeenCalledWith(options, effect);
    });

    it('simulates an unscoped send in a test runtime', async () => {
      const result = await service.sendEmail({
        to: ['a@x.test', 'b@x.test'],
        subject: 's',
        html: '<p>x</p>',
      });
      expect(result.success).toBe(true);
      expect(result.messageId).toMatch(/^mock-/);
    });

    it('refuses an unscoped send in production (no external effect)', async () => {
      process.env.NODE_ENV = 'production';
      await expect(
        service.sendEmail({ to: 'a@x.test', subject: 's', html: 'x' }),
      ).resolves.toEqual({ success: false, error: 'EMAIL_NOT_CONFIGURED' });
    });
  });

  describe('sendBulkEmail', () => {
    it('delegates to the per-recipient sender loop', async () => {
      const spy = jest
        .spyOn(sender, 'sendBulkEmail')
        .mockResolvedValue({ sent: 1, failed: 0 });
      await expect(
        service.sendBulkEmail([{ email: 'a@x.test' }], 's', 'x', T),
      ).resolves.toEqual({ sent: 1, failed: 0 });
      expect(spy).toHaveBeenCalledWith([{ email: 'a@x.test' }], 's', 'x', T);
    });

    it('handles an empty recipient list', async () => {
      await expect(service.sendBulkEmail([], 's', 'x')).resolves.toEqual({
        sent: 0,
        failed: 0,
      });
    });
  });

  describe('sendTemplateEmail', () => {
    it.each([
      ['welcome', { name: 'Amina', schoolName: 'Dar Academy' }],
      ['password_reset', { name: 'Kofi', resetUrl: 'https://reset.test/t' }],
      ['fee_reminder', { studentName: 'Ayo', amount: '50,000 KES' }],
      ['announcement', { title: 'Closed', content: 'Weather' }],
      ['nonexistent_template', { content: 'Fallback' }],
    ])('renders %s and sends', async (template, context) => {
      const result = await service.sendTemplateEmail(
        'a@x.test',
        template,
        context,
        'Subject',
      );
      expect(result.success).toBe(true);
    });

    it('passes the effect context through to sendEmail', async () => {
      const spy = jest
        .spyOn(service, 'sendEmail')
        .mockResolvedValue({ success: false, error: 'EMAIL_EFFECT_DENIED' });
      const effect = {
        scope: { tenantId: T, organizationId: O, actorId: ACTOR },
        intentId: INTENT,
      };
      await service.sendTemplateEmail(
        'a@x.test',
        'welcome',
        {},
        'Welcome',
        undefined,
        effect,
      );
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({ to: 'a@x.test', subject: 'Welcome' }),
        effect,
      );
    });

    it('logs recipient counts and outcomes when tenantId is provided', async () => {
      mockPrismaService.broadcast_logs.create.mockResolvedValue({});
      await service.sendTemplateEmail(
        ['a@x.test', 'b@x.test'],
        'announcement',
        { title: 'News' },
        'Announcement',
        T,
      );
      expect(mockPrismaService.broadcast_logs.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: T,
            recipient_count: 2,
            sent_count: 2,
            failed_count: 0,
          }),
        }),
      );
    });

    it('logs a refused send as failed', async () => {
      process.env.NODE_ENV = 'production';
      mockPrismaService.broadcast_logs.create.mockResolvedValue({});
      const result = await service.sendTemplateEmail(
        'a@x.test',
        'welcome',
        {},
        'Welcome',
        T,
      );
      expect(result.success).toBe(false);
      expect(mockPrismaService.broadcast_logs.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ sent_count: 0, failed_count: 1 }),
        }),
      );
    });
  });
});
