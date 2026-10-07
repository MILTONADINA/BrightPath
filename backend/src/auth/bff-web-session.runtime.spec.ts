import { Logger } from '@nestjs/common';
import { AuthModule } from './auth.module';
import { BFF_ENV } from './bff-runtime-config.helper';
import { BffHttpPolicy } from './bff-http-policy.helper';
import { BffSessionAuthenticator } from './bff-session-authenticator';
import { BffSessionLifecycle } from './bff-session-lifecycle.helper';
import { BffSessionStore } from './bff-session.store';
import { BffWebSessionRuntime } from './bff-web-session.runtime';

const handleKey = Buffer.alloc(32, 1).toString('base64url');
const encryptionKey = Buffer.alloc(32, 2).toString('base64url');
const enabled = (): Record<string, string> => ({
  [BFF_ENV.enabled]: 'true',
  [BFF_ENV.portalOrigin]: 'https://portal.brightpath.example',
  [BFF_ENV.providerUrl]: 'https://identity.brightpath.example',
  [BFF_ENV.providerApiKey]: 'isolated-publishable-key',
  [BFF_ENV.providerTimeoutMs]: '5000',
  [BFF_ENV.activeKeyId]: 'k1',
  [BFF_ENV.keys]: `k1:${handleKey}:${encryptionKey}`,
  [BFF_ENV.idleSeconds]: '900',
  [BFF_ENV.absoluteSeconds]: '43200',
  [BFF_ENV.loginAttemptSeconds]: '60',
  [BFF_ENV.refreshAttemptSeconds]: '30',
});
const db = { $queryRaw: jest.fn() };
const strategy = { validateProviderAccessToken: jest.fn() };

describe('BFF web session runtime assembly', () => {
  it('is disabled without the exact enable flag and logs no configuration value', () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    const runtime = BffWebSessionRuntime.fromEnvironment(
      { ...enabled(), [BFF_ENV.enabled]: 'yes' },
      db,
      strategy,
    );
    expect(runtime.components).toBeNull();
    expect(log).toHaveBeenCalledWith('BFF web session runtime is disabled');
    expect(JSON.stringify(log.mock.calls)).not.toContain('isolated');
    log.mockRestore();
  });

  it('assembles the reviewed components from enabled configuration', () => {
    const runtime = BffWebSessionRuntime.fromEnvironment(
      enabled(),
      db,
      strategy,
    );
    const components = runtime.components!;
    expect(components.policy).toBeInstanceOf(BffHttpPolicy);
    expect(components.store).toBeInstanceOf(BffSessionStore);
    expect(components.lifecycle).toBeInstanceOf(BffSessionLifecycle);
    expect(components.authenticator).toBeInstanceOf(BffSessionAuthenticator);
    const handle = components.policy
      .sessionCookie(
        'k1.' + Buffer.alloc(32, 9).toString('base64url'),
        new Date(Date.now() + 43200000),
        new Date(),
      )
      .split(';')[0];
    expect(handle).toMatch(/^__Host-bp_session=k1\./);
    expect(() =>
      components.policy.sessionCookie(
        'k1.' + Buffer.alloc(32, 9).toString('base64url'),
        new Date(Date.now() + 43200000 + 5000),
        new Date(),
      ),
    ).toThrow();
  });

  it('refuses to start when enabled configuration is invalid', () => {
    expect(() =>
      BffWebSessionRuntime.fromEnvironment(
        { ...enabled(), [BFF_ENV.portalOrigin]: 'not-a-url' },
        db,
        strategy,
      ),
    ).toThrow(`Invalid BFF web session configuration: ${BFF_ENV.portalOrigin}`);
  });

  it('is provided by AuthModule through the environment factory', () => {
    const providers = Reflect.getMetadata('providers', AuthModule) as Array<{
      provide?: unknown;
      useFactory?: (...args: unknown[]) => BffWebSessionRuntime;
      inject?: unknown[];
    }>;
    const provider = providers.find((p) => p?.provide === BffWebSessionRuntime);
    expect(provider?.inject).toHaveLength(2);
    const previous = process.env[BFF_ENV.enabled];
    delete process.env[BFF_ENV.enabled];
    try {
      const runtime = provider!.useFactory!(db, strategy);
      expect(runtime).toBeInstanceOf(BffWebSessionRuntime);
      expect(runtime.components).toBeNull();
    } finally {
      if (previous !== undefined) process.env[BFF_ENV.enabled] = previous;
    }
  });
});
