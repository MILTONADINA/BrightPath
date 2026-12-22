import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { deliverInvoiceReminder } from './finance-reminder-delivery.helper';
import { deliverEmailThroughEffectBoundary } from '../communication/email/email-effect-delivery.helper';
jest.mock('../communication/email/email-effect-delivery.helper', () => ({
  deliverEmailThroughEffectBoundary: jest.fn(async () => ({ success: true })),
}));
let saved: NodeJS.ProcessEnv;
beforeEach(() => {
  saved = { ...process.env };
  jest.clearAllMocks();
});
afterEach(() => {
  for (const name of ['MAIL_FROM', 'EMAIL_FROM']) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
});
async function payload() {
  const module = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue: {} }],
  }).compile();
  const effect = {
    boundary: {
      reserve: jest.fn(async () => 'effect-1'),
      initiate: jest.fn(async () => ({
        state: 'INDETERMINATE' as const,
        reference: 'test-ref',
      })),
    },
    store: module.get(PrismaService),
    context: {
      scope: {
        tenantId: 'tenant-1',
        organizationId: 'school-1',
        actorId: 'actor-1',
      },
      intentId: 'intent-1',
    },
  };
  return {
    module,
    effect,
    value: {
      channel: 'email',
      emails: ['recipient@example.test'],
      emailEffect: effect,
      subject: 'Test reminder',
      message: 'Test message',
    },
  };
}
it.each([undefined, '', '   '])(
  'refuses missing sender %p before reservation or provider handoff',
  async (value) => {
    for (const name of ['MAIL_FROM', 'EMAIL_FROM']) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    const f = await payload();
    await expect(deliverInvoiceReminder(f.value)).resolves.toEqual({
      status: 'failed',
      message: 'EMAIL_SENDER_NOT_CONFIGURED',
    });
    expect(deliverEmailThroughEffectBoundary).not.toHaveBeenCalled();
    expect(f.effect.boundary.reserve).not.toHaveBeenCalled();
    await f.module.close();
  },
);
it.each(['MAIL_FROM', 'EMAIL_FROM'])(
  'passes an explicit %s unchanged to the effect boundary',
  async (name) => {
    delete process.env.MAIL_FROM;
    delete process.env.EMAIL_FROM;
    process.env[name] = ' sender@example.test ';
    const f = await payload();
    await expect(deliverInvoiceReminder(f.value)).resolves.toEqual({
      status: 'sent',
    });
    expect(deliverEmailThroughEffectBoundary).toHaveBeenCalledWith(
      f.effect.boundary,
      f.effect.store,
      f.effect.context,
      {
        from: 'sender@example.test',
        to: ['recipient@example.test'],
        subject: 'Test reminder',
        text: 'Test message',
      },
    );
    await f.module.close();
  },
);
