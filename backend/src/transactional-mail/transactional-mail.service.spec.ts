import { Logger } from '@nestjs/common';
import {
  CaptureMailAdapter,
  capturedToken,
} from './adapters/capture-mail.adapter';
import { DisabledMailAdapter } from './adapters/disabled-mail.adapter';
import { createTransactionalMailPort } from './transactional-mail.module';
import { TransactionalMailService } from './transactional-mail.service';
import { double } from '../../test/support/test-double';

const ORIGIN = 'https://portal.brightpath.example';
const TOKEN = 'k1.AbCdEfGhIjKlMnOpQrStUvWxYz0123456789_-AbCdE';
const EXPIRES = new Date('2026-10-08T13:45:00.000Z');
const input = {
  to: 'Teacher@School.Example',
  token: TOKEN,
  expiresAt: EXPIRES,
};

function build(origin: string | null = ORIGIN) {
  const port = new CaptureMailAdapter();
  return { port, service: new TransactionalMailService(port, origin) };
}

describe('INV-SEC-031 the one transactional-mail operation', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    delete process.env.SCHOOL_NAME;
  });

  it('is disabled, attempting nothing, while no provider or origin is configured', async () => {
    const disabled = new TransactionalMailService(
      new DisabledMailAdapter(),
      null,
    );
    expect(disabled.enabled).toBe(false);
    await expect(disabled.sendPasswordRecovery(input)).resolves.toBe(
      'DISABLED',
    );
    await expect(disabled.sendPasswordChanged({ to: input.to })).resolves.toBe(
      'DISABLED',
    );
    // A provider without an origin cannot build a link: still disabled.
    const { port, service } = build(null);
    expect(service.enabled).toBe(false);
    await expect(service.sendInvitation(input)).resolves.toBe('DISABLED');
    expect(port.messages).toHaveLength(0);
  });

  it.each([
    ['sendAccountSetup', 'account_setup', '/set-password'],
    ['sendInvitation', 'invitation', '/accept-invitation'],
    ['sendPasswordRecovery', 'password_recovery', '/reset-password'],
  ] as const)(
    '%s builds its link from the configured origin with the token ONLY in the fragment',
    async (method, kind, route) => {
      const { port, service } = build();
      await expect(service[method](input)).resolves.toBe('SENT');
      const [message] = port.messages;
      expect(message.kind).toBe(kind);
      expect(message.to).toBe('Teacher@School.Example');
      const link = `${ORIGIN}${route}#token=${TOKEN}`;
      expect(message.text).toContain(link);
      expect(message.html).toContain(`href="${link}"`);
      expect(capturedToken(message)).toBe(TOKEN);
      // The token is never in a path or query a log could retain.
      const url = new URL(link);
      expect(url.search).toBe('');
      expect(url.pathname).toBe(route);
    },
  );

  it('accepts a legacy 64-hex invitation token and refuses anything unsafe', async () => {
    const { port, service } = build();
    const hex = 'a1b2c3d4'.repeat(8);
    await expect(
      service.sendInvitation({ ...input, token: hex }),
    ).resolves.toBe('SENT');
    for (const bad of [
      '',
      'short',
      'k1.has space-in-token-0123456789',
      'k1.<script>0123456789abc',
      'x'.repeat(200),
    ])
      await expect(
        service.sendInvitation({ ...input, token: bad }),
      ).resolves.toBe('FAILED');
    expect(port.messages).toHaveLength(1);
  });

  it('refuses anything but exactly one mailbox before any provider sees it', async () => {
    const { port, service } = build();
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    for (const to of [
      'a@b.example, c@d.example',
      'a@b.example\r\nBcc: x@y.example',
      'Name <a@b.example>',
      'no-at-sign',
      `${'x'.repeat(250)}@b.example`,
      '',
      double<string>(undefined),
    ])
      await expect(
        service.sendPasswordRecovery({ ...input, to }),
      ).resolves.toBe('FAILED');
    expect(port.messages).toHaveLength(0);
    expect(warn).toHaveBeenCalledWith(
      'Mail password_recovery refused: recipient is not one mailbox',
    );
  });

  it('maps provider outcomes and never lets a provider failure escape or leak', async () => {
    const { port, service } = build();
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    port.scripted.push(
      { status: 'FAILED' },
      { status: 'DISABLED' },
      new Error(`provider exploded for ${input.to} ${TOKEN}`),
    );
    await expect(service.sendAccountSetup(input)).resolves.toBe('FAILED');
    await expect(service.sendAccountSetup(input)).resolves.toBe('DISABLED');
    await expect(service.sendAccountSetup(input)).resolves.toBe('FAILED');
    const logged = JSON.stringify(warn.mock.calls);
    expect(logged).not.toContain(TOKEN);
    expect(logged).not.toContain('Teacher@School.Example');
    expect(logged).toContain('was not confirmed by the provider');
    expect(logged).toContain('failed before confirmation');
  });

  it('defaults the school name from the environment and lets a caller override it', async () => {
    process.env.SCHOOL_NAME = 'Kisumu Day School';
    const { port, service } = build();
    await service.sendInvitation({ ...input, role: 'org_admin' });
    await service.sendInvitation({ ...input, schoolName: 'Other School' });
    expect(port.messages[0].subject).toBe(
      'You are invited to join Kisumu Day School',
    );
    expect(port.messages[1].subject).toBe(
      'You are invited to join Other School',
    );
  });

  it('sends the password-changed notice without any link', async () => {
    const { port, service } = build();
    await expect(
      service.sendPasswordChanged({
        to: 'teacher@school.example',
        recipientName: 'Amina',
        at: EXPIRES,
      }),
    ).resolves.toBe('SENT');
    expect(port.messages[0].kind).toBe('password_changed');
    expect(port.messages[0].text).toContain('2026-10-08 13:45 UTC');
    expect(port.messages[0].text).not.toContain('http');
    await service.sendPasswordChanged({ to: 'teacher@school.example' });
    expect(port.messages).toHaveLength(2);
  });
});

describe('INV-SEC-031 provider selection', () => {
  const email = { sendEmail: jest.fn() };
  it.each([
    ['disabled', 'disabled', false],
    ['capture', 'capture', true],
    ['resend', 'resend', true],
  ] as const)(
    'binds the %s adapter and nothing else',
    (provider, name, enabled) => {
      const port = createTransactionalMailPort(
        { provider, origin: ORIGIN, from: 'noreply@mail.example' },
        email,
      );
      expect(port.provider).toBe(name);
      expect(port.enabled).toBe(enabled);
    },
  );
});
