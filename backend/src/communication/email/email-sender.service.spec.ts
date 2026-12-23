import { Test, TestingModule } from '@nestjs/testing';
import { EmailSenderService } from './email-sender.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ApiReplayEffectBoundaryService } from '../../common/api-replay/api-replay-effect-boundary.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

const T = '11111111-1111-4111-8111-111111111111';
const O = '22222222-2222-4222-8222-222222222222';
const ACTOR = '66666666-6666-4666-8666-666666666666';
const INTENT = '33333333-3333-4333-8333-333333333333';
const effect = {
  scope: { tenantId: T, organizationId: O, actorId: ACTOR },
  intentId: INTENT,
};

describe('EmailSenderService (BPB-API-REPLAY email effect boundary)', () => {
  let prisma: {
    broadcast_logs: { create: jest.Mock };
    $transaction: jest.Mock;
    api_replay_external_effects: { findFirst: jest.Mock };
  };
  let boundary: { reserve: jest.Mock; initiate: jest.Mock };
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    process.env.MAIL_FROM = 'sender@example.test';
  });

  const build = async (withBoundary = true): Promise<EmailSenderService> => {
    prisma = {
      broadcast_logs: { create: jest.fn().mockResolvedValue({}) },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn({})),
      api_replay_external_effects: { findFirst: jest.fn() },
    };
    boundary = {
      reserve: jest.fn().mockResolvedValue('effect-1'),
      initiate: jest.fn().mockResolvedValue({
        state: 'INDETERMINATE',
        reference: 'sandbox-email-ref',
      }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailSenderService,
        { provide: PrismaService, useValue: prisma },
        ...(withBoundary
          ? [{ provide: ApiReplayEffectBoundaryService, useValue: boundary }]
          : []),
      ],
    }).compile();
    return module.get(EmailSenderService);
  };

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    jest.clearAllMocks();
  });

  describe('from address', () => {
    it('uses MAIL_FROM, then EMAIL_FROM, with no built-in sender', async () => {
      process.env.MAIL_FROM = 'a@x.test';
      expect((await build()).defaultFrom).toBe('a@x.test');
      delete process.env.MAIL_FROM;
      process.env.EMAIL_FROM = 'b@x.test';
      expect((await build()).defaultFrom).toBe('b@x.test');
      delete process.env.EMAIL_FROM;
      expect((await build()).defaultFrom).toBe('');
    });
  });

  describe('sendEmail with an effect context (the only initiating path)', () => {
    it('reserves first, then initiates through the boundary with the default from', async () => {
      process.env.MAIL_FROM = 'sender@example.test';
      delete process.env.EMAIL_FROM;
      const sender = await build();
      const result = await sender.sendEmail(
        { to: 'p@x.test', subject: 's', html: '<p>x</p>' },
        effect,
      );
      expect(result).toEqual({
        success: true,
        messageId: 'sandbox-email-ref',
        effectId: 'effect-1',
        effectState: 'INDETERMINATE',
      });
      expect(boundary.reserve).toHaveBeenCalledWith({}, effect.scope, {
        intentId: INTENT,
        catalogueOperationId: 'EMAIL.TRANSACTIONAL.SEND',
        provider: 'sandbox-email',
      });
      expect(boundary.initiate).toHaveBeenCalledWith(
        effect.scope,
        'effect-1',
        expect.objectContaining({
          from: 'sender@example.test',
          to: 'p@x.test',
        }),
      );
      expect(boundary.reserve.mock.invocationCallOrder[0]).toBeLessThan(
        boundary.initiate.mock.invocationCallOrder[0],
      );
    });

    it('a boundary denial is non-delivery, never a fabricated send', async () => {
      const sender = await build();
      boundary.initiate.mockRejectedValueOnce(
        new DomainException(ErrorCode.IDEMPOTENCY_EFFECT_DENIED, 'denied'),
      );
      await expect(
        sender.sendEmail({ to: 'p@x.test', subject: 's', html: 'x' }, effect),
      ).resolves.toEqual({
        success: false,
        error: 'EMAIL_EFFECT_DENIED',
        effectId: 'effect-1',
        effectState: 'RESERVED',
      });
    });

    it('fails closed when the boundary is not available', async () => {
      const sender = await build(false);
      await expect(
        sender.sendEmail({ to: 'p@x.test', subject: 's', html: 'x' }, effect),
      ).resolves.toEqual({ success: false, error: 'EMAIL_EFFECT_DENIED' });
    });
  });

  describe('sendEmail without an effect context', () => {
    it('simulates only in an explicit development/test runtime and never touches the boundary', async () => {
      process.env.NODE_ENV = 'test';
      const sender = await build();
      const result = await sender.sendEmail({
        to: ['a@x.test', 'b@x.test'],
        subject: 's',
        html: 'x',
      });
      expect(result.success).toBe(true);
      expect(result.messageId).toMatch(/^mock-/);
      expect(boundary.reserve).not.toHaveBeenCalled();
      expect(boundary.initiate).not.toHaveBeenCalled();
    });

    it('does not log recipient addresses or subjects', async () => {
      process.env.NODE_ENV = 'test';
      const sender = await build();
      const log = jest.spyOn(sender.logger, 'log');
      await sender.sendEmail({
        to: 'secret@x.test',
        subject: 'Private',
        html: 'x',
      });
      const logged = JSON.stringify(log.mock.calls);
      expect(logged).not.toContain('secret@x.test');
      expect(logged).not.toContain('Private');
    });

    it('refuses in production: an unscoped send has no reservation or recheck', async () => {
      process.env.NODE_ENV = 'production';
      const sender = await build();
      await expect(
        sender.sendEmail({ to: 'p@x.test', subject: 's', html: 'x' }),
      ).resolves.toEqual({ success: false, error: 'EMAIL_NOT_CONFIGURED' });
      expect(boundary.initiate).not.toHaveBeenCalled();
    });
  });

  describe('sendBulkEmail', () => {
    it('sends per recipient through sendEmail and logs when tenantId is given', async () => {
      process.env.NODE_ENV = 'test';
      const sender = await build();
      const spy = jest.spyOn(sender, 'sendEmail');
      const out = await sender.sendBulkEmail(
        [{ email: 'a@x.test' }, { email: 'b@x.test' }],
        's',
        '<p>x</p>',
        T,
      );
      expect(out).toEqual({ sent: 2, failed: 0 });
      expect(spy).toHaveBeenCalledTimes(2);
      expect(prisma.broadcast_logs.create).toHaveBeenCalledTimes(1);
    });

    it('counts refusals as failures in production and does not log without tenantId', async () => {
      process.env.NODE_ENV = 'production';
      const sender = await build();
      const out = await sender.sendBulkEmail([{ email: 'a@x.test' }], 's', 'x');
      expect(out).toEqual({ sent: 0, failed: 1 });
      expect(prisma.broadcast_logs.create).not.toHaveBeenCalled();
    });
  });

  describe('logEmail', () => {
    it('persists initiated_by as null and swallows DB errors', async () => {
      const sender = await build();
      await sender.logEmail(T, 's', 2, 1, 1);
      expect(prisma.broadcast_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: T,
          broadcast_type: 'email',
          recipient_count: 2,
          sent_count: 1,
          failed_count: 1,
          initiated_by: null,
        }),
      });
      prisma.broadcast_logs.create.mockRejectedValueOnce(new Error('db'));
      await expect(sender.logEmail(T, 's', 1, 0, 1)).resolves.toBeUndefined();
    });
  });

  describe('stripHtml', () => {
    it('removes tags and trims', async () => {
      const sender = await build();
      expect(sender.stripHtml('  <p>Hi <b>there</b><br/></p> ')).toBe(
        'Hi there',
      );
    });
  });
});
