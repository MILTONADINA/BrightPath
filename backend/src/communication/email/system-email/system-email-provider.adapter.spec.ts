import {
  SYSTEM_EMAIL_PROVIDER_KEY_INVALID,
  SYSTEM_EMAIL_PROVIDER_REFUSED,
  SYSTEM_EMAIL_PROVIDER_UNAVAILABLE,
  SystemEmailSinkProvider,
} from './system-email-provider.adapter';
import type { SystemEmailEnvelope } from './system-email-boundary.types';

const EFFECT = '22222222-2222-4222-8222-222222222222';

const ENVELOPE: SystemEmailEnvelope = Object.freeze({
  to: 'identity@example.test',
  from: 'noreply@bp-staging.localhost',
  subject: 'Identity ceremony',
  html: '<a href="https://portal.example.test/recover">Continue</a>',
  text: 'https://portal.example.test/recover',
});

/** The staging sink settings the backend already runs with. */
function sinkEnv(): Record<string, string | undefined> {
  return {
    NODE_ENV: 'development',
    MAIL_SINK_ENABLED: 'true',
    SMTP_HOST: 'mailpit',
    SMTP_PORT: '1025',
    SMTP_USER: '',
    SMTP_PASS: '',
  };
}

describe('System email sink provider', () => {
  it('passes the reserved effect id to the transport as its idempotency key', async () => {
    const transport = jest.fn(() =>
      Promise.resolve({ messageId: `<${EFFECT}@brightpath.invalid>` }),
    );
    const provider = new SystemEmailSinkProvider(() => sinkEnv(), transport);
    await expect(provider.initiate(ENVELOPE, EFFECT)).resolves.toEqual({
      reference: `<${EFFECT}@brightpath.invalid>`,
    });
    expect(transport).toHaveBeenCalledTimes(1);
    expect(transport).toHaveBeenCalledWith(
      expect.objectContaining({ host: 'mailpit', port: 1025 }),
      {
        to: 'identity@example.test',
        from: 'noreply@bp-staging.localhost',
        subject: 'Identity ceremony',
        html: '<a href="https://portal.example.test/recover">Continue</a>',
        text: 'https://portal.example.test/recover',
      },
      EFFECT,
    );
  });

  it('refuses a key that is not a durable effect id before any transport call', async () => {
    const transport = jest.fn();
    const provider = new SystemEmailSinkProvider(() => sinkEnv(), transport);
    for (const key of ['', 'effect-1', `${EFFECT}0`]) {
      await expect(provider.initiate(ENVELOPE, key)).rejects.toThrow(
        SYSTEM_EMAIL_PROVIDER_KEY_INVALID,
      );
    }
    expect(transport).not.toHaveBeenCalled();
  });

  it('has no transport outside an explicit development/test sink', async () => {
    const transport = jest.fn();
    for (const env of [
      { ...sinkEnv(), NODE_ENV: 'production' },
      { ...sinkEnv(), NODE_ENV: '' },
      { ...sinkEnv(), VERCEL: '1' },
      { ...sinkEnv(), MAIL_SINK_ENABLED: 'false' },
      { ...sinkEnv(), SMTP_HOST: '' },
    ]) {
      const provider = new SystemEmailSinkProvider(() => env, transport);
      await expect(provider.initiate(ENVELOPE, EFFECT)).rejects.toThrow(
        SYSTEM_EMAIL_PROVIDER_UNAVAILABLE,
      );
    }
    expect(transport).not.toHaveBeenCalled();
  });

  it('never invents a reference the transport did not return', async () => {
    for (const delivered of [{}, { messageId: '' }, { messageId: '   ' }]) {
      const provider = new SystemEmailSinkProvider(
        () => sinkEnv(),
        jest.fn(() => Promise.resolve(delivered)),
      );
      await expect(provider.initiate(ENVELOPE, EFFECT)).rejects.toThrow(
        SYSTEM_EMAIL_PROVIDER_REFUSED,
      );
    }
  });
});
