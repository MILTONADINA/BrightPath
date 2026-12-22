import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailSenderService } from './email-sender.service';
import { deliverEmailThroughEffectBoundary } from './email-effect-delivery.helper';
import { ApiReplayEffectBoundaryService } from '../../common/api-replay/api-replay-effect-boundary.service';

jest.mock('./email-effect-delivery.helper', () => ({
  EMAIL_EFFECT_ERRORS: { denied: 'EMAIL_EFFECT_DENIED' },
  deliverEmailThroughEffectBoundary: jest.fn(async () => ({
    success: false,
    error: 'EMAIL_EFFECT_DENIED',
  })),
}));

describe('F-013 sender identity is explicit before email effects', () => {
  const original = process.env;
  beforeEach(() => {
    process.env = { NODE_ENV: 'production' };
    jest.clearAllMocks();
  });
  afterEach(() => {
    process.env = original;
  });
  async function build() {
    const module = await Test.createTestingModule({
      providers: [
        EmailSenderService,
        { provide: PrismaService, useValue: {} },
        { provide: ApiReplayEffectBoundaryService, useValue: {} },
      ],
    }).compile();
    return module.get(EmailSenderService);
  }
  it.each([undefined, '', '  \t'])(
    'refuses absent or blank MAIL_FROM and EMAIL_FROM (%p)',
    async (value) => {
      if (value !== undefined) {
        process.env.MAIL_FROM = value;
        process.env.EMAIL_FROM = value;
      }
      const service = await build();
      await expect(
        service.sendEmail(
          { to: 'person@example.test', subject: 'test' },
          {
            kind: 'tenant',
            scope: {
              tenantId: 'tenant-1',
              organizationId: 'school-1',
              actorId: 'actor-1',
            },
            intentId: 'intent-1',
          },
        ),
      ).resolves.toEqual({
        success: false,
        error: 'EMAIL_SENDER_NOT_CONFIGURED',
      });
      expect(deliverEmailThroughEffectBoundary).not.toHaveBeenCalled();
    },
  );
  it.each(['MAIL_FROM', 'EMAIL_FROM'])(
    'uses explicit %s instead of a built-in mailbox',
    async (name) => {
      process.env[name] = 'sender@example.test';
      const service = await build();
      expect(service.defaultFrom).toBe('sender@example.test');
      await expect(
        service.sendEmail({ to: 'person@example.test', subject: 'test' }),
      ).resolves.toEqual({ success: false, error: 'EMAIL_NOT_CONFIGURED' });
    },
  );
  it('an explicit request sender needs no deployment default', async () => {
    const service = await build();
    await expect(
      service.sendEmail({
        to: 'person@example.test',
        subject: 'test',
        from: 'sender@example.test',
      }),
    ).resolves.toEqual({ success: false, error: 'EMAIL_NOT_CONFIGURED' });
  });
  it.each<[string, Record<string, string>]>([
    ['a Vercel runtime', { NODE_ENV: 'development', VERCEL: '1' }],
    ['a preview deployment', { NODE_ENV: 'test', VERCEL_ENV: 'preview' }],
  ])('never simulates an unscoped send in %s', async (_name, runtime) => {
    process.env = { ...runtime, MAIL_FROM: 'sender@example.test' };
    const service = await build();
    await expect(
      service.sendEmail({ to: 'person@example.test', subject: 'test' }),
    ).resolves.toEqual({ success: false, error: 'EMAIL_NOT_CONFIGURED' });
  });
});
