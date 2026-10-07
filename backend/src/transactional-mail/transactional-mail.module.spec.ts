import { Test } from '@nestjs/testing';
import { EmailService } from '../communication/email/email.service';
import { CaptureMailAdapter } from './adapters/capture-mail.adapter';
import { DisabledMailAdapter } from './adapters/disabled-mail.adapter';
import { TRANSACTIONAL_MAIL_ENV } from './transactional-mail.config';
import { TransactionalMailModule } from './transactional-mail.module';
import { TRANSACTIONAL_MAIL_PORT } from './transactional-mail.port';
import { TransactionalMailService } from './transactional-mail.service';

const E = TRANSACTIONAL_MAIL_ENV;
const providers = Reflect.getMetadata(
  'providers',
  TransactionalMailModule,
) as unknown[];

/** The module's own providers, without the EmailModule it imports for the resend adapter. */
async function build(env: Record<string, string | undefined>) {
  const saved = { ...process.env };
  for (const name of [
    E.provider,
    E.origin,
    E.from,
    E.resendApiKey,
    'NODE_ENV',
    'VERCEL',
    'VERCEL_ENV',
  ])
    delete process.env[name];
  Object.assign(process.env, env);
  try {
    return await Test.createTestingModule({
      providers: [
        ...(providers as never[]),
        { provide: EmailService, useValue: { sendEmail: jest.fn() } },
      ],
    }).compile();
  } finally {
    process.env = saved;
  }
}

describe('INV-SEC-031 transactional mail module wiring', () => {
  it('binds the disabled adapter and an unavailable operation by default', async () => {
    const module = await build({});
    expect(module.get(TRANSACTIONAL_MAIL_PORT)).toBeInstanceOf(
      DisabledMailAdapter,
    );
    const service = module.get(TransactionalMailService);
    expect(service.enabled).toBe(false);
    await expect(
      service.sendPasswordRecovery({
        to: 'a@school.example',
        token: 'k1.AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-AbCdE',
        expiresAt: new Date(),
      }),
    ).resolves.toBe('DISABLED');
  });

  it('binds capture only on explicit selection with the exact portal origin', async () => {
    const module = await build({
      [E.provider]: 'capture',
      [E.origin]: 'https://portal.brightpath.example',
      NODE_ENV: 'test',
    });
    expect(module.get(TRANSACTIONAL_MAIL_PORT)).toBeInstanceOf(
      CaptureMailAdapter,
    );
    expect(module.get(TransactionalMailService).enabled).toBe(true);
  });

  it('refuses to start with capture in a hosted runtime or an unusable selection', async () => {
    await expect(
      build({
        [E.provider]: 'capture',
        [E.origin]: 'https://portal.brightpath.example',
        NODE_ENV: 'production',
      }),
    ).rejects.toThrow('Invalid transactional mail configuration');
    await expect(build({ [E.provider]: 'resend' })).rejects.toThrow(
      'Invalid transactional mail configuration',
    );
  });
});
