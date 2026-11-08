import { APP_GUARD } from '@nestjs/core';
import { BffIntakeGate } from './bff-intake.gate';
import { BffWebSessionController } from './bff-web-session.controller';
import { BFF_WEB_SESSION_RUNTIME } from './bff-web-session.runtime';

// INV-SEC-035: while BFF_WEB_SESSION_ENABLED is off no BFF guard or route is
// registered; with it true both are registered. Module decorators are evaluated
// at import, so each case loads the modules in an isolated registry.

const key = (fill: number) => Buffer.alloc(32, fill).toString('base64url');
const enabledEnv = {
  BFF_WEB_SESSION_ENABLED: 'true',
  BFF_SESSION_ACTIVE_KEY_ID: 'v1',
  BFF_SESSION_KEYS: 'v1',
  BFF_HANDLE_KEY_V1: key(1),
  BFF_ENCRYPTION_KEY_V1: key(2),
  BFF_IDLE_TIMEOUT_SECONDS: '900',
  BFF_ABSOLUTE_TIMEOUT_SECONDS: '3600',
};

const BFF_NAMES = Object.keys(enabledEnv).concat([
  'BFF_PORTAL_ORIGIN',
  'SUPABASE_URL',
  'SUPABASE_ANON_KEY',
]);

describe('BFF registration is decided at module construction (INV-SEC-035)', () => {
  const saved = process.env;

  afterEach(() => {
    process.env = saved;
  });

  function loadModules(bff: Record<string, string | undefined>) {
    const env: Record<string, string | undefined> = { ...saved };
    for (const name of BFF_NAMES) delete env[name];
    process.env = { ...env, ...bff } as NodeJS.ProcessEnv;
    let loaded: { app: any; auth: any } | undefined;
    jest.isolateModules(() => {
      const config = require('@nestjs/config');
      jest
        .spyOn(config.ConfigModule, 'forRoot')
        .mockReturnValue({ module: config.ConfigModule });
      loaded = {
        app: require('../app.module').AppModule,
        auth: require('./auth.module').AuthModule,
      };
    });
    return loaded!;
  }

  const intakeGates = (providers: any[]) =>
    providers.filter(
      (p) =>
        p &&
        typeof p === 'object' &&
        p.provide === APP_GUARD &&
        p.useClass?.name === BffIntakeGate.name,
    );

  it.each([
    ['unset', undefined],
    ['empty', ''],
    ['false', 'false'],
  ])(
    'flag %s: no BFF guard in the provider list and no BFF route registered',
    (_name, value) => {
      const { app, auth } = loadModules({
        BFF_WEB_SESSION_ENABLED: value,
      });
      const providers = Reflect.getMetadata('providers', app) as unknown[];
      expect(intakeGates(providers)).toHaveLength(0);
      const controllers = (
        Reflect.getMetadata('controllers', auth) as unknown[]
      ).map((c) => c.name);
      expect(controllers).not.toContain(BffWebSessionController.name);
    },
  );

  it('flag true: the intake guard and the web-session controller are registered before the throttler', () => {
    const { app, auth } = loadModules(enabledEnv);
    const providers = Reflect.getMetadata('providers', app) as unknown[];
    const gates = intakeGates(providers);
    expect(gates).toHaveLength(1);
    const names = providers.map((p) =>
      typeof p === 'object' && p?.provide === APP_GUARD
        ? p.useClass?.name
        : undefined,
    );
    expect(names.indexOf(BffIntakeGate.name)).toBeGreaterThan(
      names.indexOf('ReleaseAdmissionGuard'),
    );
    expect(names.indexOf(BffIntakeGate.name)).toBeLessThan(
      names.indexOf('AppThrottlerGuard'),
    );
    const controllers = (
      Reflect.getMetadata('controllers', auth) as unknown[]
    ).map((c) => c.name);
    expect(controllers).toContain(BffWebSessionController.name);
  });

  it('offline export (SWAGGER_EXPORT=true, switch off) documents the controller but registers no guard and no runtime', () => {
    const { app, auth } = loadModules({
      SWAGGER_EXPORT: 'true',
      BFF_WEB_SESSION_ENABLED: undefined,
    });
    const providers = Reflect.getMetadata('providers', app) as unknown[];
    expect(intakeGates(providers)).toHaveLength(0);
    const controllers = Reflect.getMetadata('controllers', auth) as Array<{
      name: string;
    }>;
    expect(controllers.map((c) => c.name)).toContain(
      BffWebSessionController.name,
    );
    const runtimeProvider = (
      Reflect.getMetadata('providers', auth) as Array<{
        provide?: unknown;
        useFactory?: () => unknown;
      }>
    ).find((p) => p.provide === BFF_WEB_SESSION_RUNTIME);
    expect(runtimeProvider?.useFactory?.()).toBeNull();
  });

  it.each(['1', 'yes', 'TRUE', ' '])(
    'a malformed flag value %p refuses to load and names only the variable',
    (value) => {
      expect(() => loadModules({ BFF_WEB_SESSION_ENABLED: value })).toThrow(
        'Invalid BFF configuration: BFF_WEB_SESSION_ENABLED',
      );
    },
  );
});
