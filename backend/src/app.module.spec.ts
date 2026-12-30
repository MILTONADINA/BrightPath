import { ThrottlerModule } from '@nestjs/throttler';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { CommonModule } from './common/common.module';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { HealthModule } from './health/health.module';
import { ReleaseAdmissionGuard } from './common/guards/release-admission.guard';
import { ReleasePreGateThrottlerGuard } from './common/guards/release-pregate-throttler.guard';
import { ReleaseAuthorityFenceInterceptor } from './release-authority/release-authority-fence.interceptor';
import { ReleaseAuthorityModule } from './release-authority/release-authority.module';
import {
  ApplicationResponseFenceInterceptor,
  BffResponseFenceInterceptor,
} from './release-authority/release-response-scope.interceptor';
import { PurposeElevationGuard } from './auth/web-credentials/purpose-elevation.guard';
import { PurposeElevationInterceptor } from './auth/web-credentials/purpose-elevation.interceptor';

// AppModule validates production configuration as soon as it is imported.
// This suite inspects Nest decorator metadata only, so replace the ConfigModule
// factory before loading AppModule rather than supplying invented credentials.
const configModuleImport = Promise.resolve({ module: ConfigModule });
const configForRoot = jest
  .spyOn(ConfigModule, 'forRoot')
  .mockReturnValue(configModuleImport);
const { AppModule } =
  jest.requireActual<typeof import('./app.module')>('./app.module');

afterAll(() => configForRoot.mockRestore());

describe('AppModule', () => {
  it('INV-SEC-236/260 registers one BFF outer fence and preserves the imported application fence', () => {
    const providers: Array<{ provide?: unknown; useClass?: unknown }> =
      Reflect.getMetadata('providers', AppModule);
    const interceptors = providers.filter((p) => p.provide === APP_INTERCEPTOR);
    expect(interceptors[0]).toEqual({
      provide: APP_INTERCEPTOR,
      useClass: BffResponseFenceInterceptor,
    });
    expect(
      interceptors.filter((p) => p.useClass === BffResponseFenceInterceptor),
    ).toHaveLength(1);
    const releaseProviders: Array<{ provide?: unknown }> = Reflect.getMetadata(
      'providers',
      ReleaseAuthorityModule,
    );
    expect(
      releaseProviders.filter((p) => p.provide === APP_INTERCEPTOR),
    ).toEqual([
      {
        provide: APP_INTERCEPTOR,
        useClass: ApplicationResponseFenceInterceptor,
      },
    ]);
    expect(Reflect.getMetadata('exports', ReleaseAuthorityModule)).toContain(
      ReleaseAuthorityFenceInterceptor,
    );
  });
  it('INV-SEC-276 evaluates step-up after every guard: an interceptor directly after the BFF fence, never a global guard', () => {
    const providers: Array<{ provide?: unknown; useClass?: unknown }> =
      Reflect.getMetadata('providers', AppModule);
    const guards = providers.filter((p) => p.provide === APP_GUARD);
    expect(guards.some((p) => p.useClass === PurposeElevationGuard)).toBe(
      false,
    );
    const interceptors = providers.filter((p) => p.provide === APP_INTERCEPTOR);
    expect(interceptors.slice(0, 2)).toEqual([
      { provide: APP_INTERCEPTOR, useClass: BffResponseFenceInterceptor },
      { provide: APP_INTERCEPTOR, useClass: PurposeElevationInterceptor },
    ]);
    expect(
      interceptors.filter((p) => p.useClass === PurposeElevationInterceptor),
    ).toHaveLength(1);
  });
  it('should be defined', () => {
    expect(AppModule).toBeDefined();
  });

  it('builds the postgres throttler options from the injected prisma client', () => {
    const imports = Reflect.getMetadata('imports', AppModule) as unknown[];
    const factories: Array<
      (prisma: unknown) => {
        throttlers: Array<{ name: string; limit: number }>;
      }
    > = [];
    const seen = new Set<unknown>();
    const walk = (value: unknown) => {
      if (
        !value ||
        (typeof value !== 'object' && typeof value !== 'function') ||
        seen.has(value)
      )
        return;
      seen.add(value);
      if (
        typeof value === 'function' &&
        value.toString().includes('throttlers')
      ) {
        factories.push(
          value as (prisma: unknown) => {
            throttlers: Array<{ name: string; limit: number }>;
          },
        );
      }
      for (const child of Object.values(value as object)) walk(child);
    };
    imports.forEach(walk);
    const options = factories
      .map((factory) => factory({ tag: 'prisma' }))
      .find((item) => item?.throttlers);
    expect(options?.throttlers.map((tier) => tier.name)).toEqual([
      'short',
      'medium',
      'long',
    ]);
    expect(ThrottlerModule).toBeDefined();
  });

  it('should be a class that can be instantiated', () => {
    const instance = new AppModule();
    expect(instance).toBeInstanceOf(AppModule);
  });

  it('should have Module decorator metadata', () => {
    // Nest stores metadata via Reflect. The module should have 'imports' metadata.
    const imports = Reflect.getMetadata('imports', AppModule);
    expect(imports).toBeDefined();
    expect(Array.isArray(imports)).toBe(true);
    expect(imports.length).toBeGreaterThan(0);
  });

  it('should have controllers metadata', () => {
    const controllers = Reflect.getMetadata('controllers', AppModule);
    expect(controllers).toBeDefined();
    expect(Array.isArray(controllers)).toBe(true);
    expect(controllers.length).toBeGreaterThan(0);
  });

  it('should have providers metadata', () => {
    const providers = Reflect.getMetadata('providers', AppModule);
    expect(providers).toBeDefined();
    expect(Array.isArray(providers)).toBe(true);
    expect(providers.length).toBeGreaterThan(0);
  });

  it('should include AppService in providers', () => {
    const providers = Reflect.getMetadata('providers', AppModule);
    // Providers can be classes or provider objects
    const providerNames = providers.map((p: any) =>
      typeof p === 'function'
        ? p.name
        : p.provide?.name || p.provide || p.useClass?.name,
    );
    expect(providerNames).toContain('AppService');
  });

  it('should include AppController in controllers', () => {
    const controllers = Reflect.getMetadata('controllers', AppModule);
    const controllerNames = controllers.map((c: any) => c.name);
    expect(controllerNames).toContain('AppController');
  });

  it('should include ThrottlerGuard as APP_GUARD', () => {
    const providers = Reflect.getMetadata('providers', AppModule);
    const guards = providers.filter(
      (p: any) =>
        p.provide?.toString() === 'APP_GUARD' || p.provide === 'APP_GUARD',
    );
    expect(guards.length).toBeGreaterThanOrEqual(1);
  });

  it('registers the fail-closed release boundary as the first global guard', () => {
    const providers = Reflect.getMetadata('providers', AppModule) as Array<{
      provide?: unknown;
      useClass?: unknown;
    }>;
    const guards = providers.filter(
      (provider) => provider.provide === APP_GUARD,
    );

    // INV-AUTHZ-043: the per-IP pre-gate budget runs first, then the
    // fail-closed release boundary, before every other global guard.
    expect(guards.slice(0, 2)).toEqual([
      { provide: APP_GUARD, useClass: ReleasePreGateThrottlerGuard },
      { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
    ]);
  });

  it('should include ResponseInterceptor as APP_INTERCEPTOR', () => {
    const imports = Reflect.getMetadata('imports', AppModule) as unknown[];
    expect(imports).toContain(CommonModule);

    // ResponseInterceptor is intentionally registered by the @Global
    // CommonModule. Counting AppModule interceptors was vacuous because the
    // unrelated IdempotencyInterceptor kept that assertion green after the
    // response envelope disappeared.
    const commonProviders = Reflect.getMetadata(
      'providers',
      CommonModule,
    ) as Array<{ provide?: unknown; useClass?: unknown }>;
    expect(commonProviders).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          provide: APP_INTERCEPTOR,
          useClass: ResponseInterceptor,
        }),
      ]),
    );
  });

  it('should include validated ConfigModule metadata without evaluating environment values', async () => {
    const imports = Reflect.getMetadata('imports', AppModule);
    const resolvedImports = await Promise.all(imports);
    expect(
      resolvedImports.some((entry: unknown) => {
        if (typeof entry === 'function') return entry === ConfigModule;
        return (
          typeof entry === 'object' &&
          entry !== null &&
          'module' in entry &&
          entry.module === ConfigModule
        );
      }),
    ).toBe(true);
    expect(configForRoot).toHaveBeenCalledWith(
      expect.objectContaining({
        isGlobal: true,
        validate: expect.any(Function),
      }),
    );
  });

  it('should include PrismaModule in imports', () => {
    const imports = Reflect.getMetadata('imports', AppModule);
    const hasPrismaModule = imports.some((imp: any) => {
      if (typeof imp === 'function') return imp.name === 'PrismaModule';
      if (imp && imp.module) return imp.module.name === 'PrismaModule';
      return false;
    });
    expect(hasPrismaModule).toBe(true);
  });

  it('should include AuthModule in imports', () => {
    const imports = Reflect.getMetadata('imports', AppModule);
    const hasAuthModule = imports.some((imp: any) => {
      if (typeof imp === 'function') return imp.name === 'AuthModule';
      if (imp && imp.module) return imp.module.name === 'AuthModule';
      return false;
    });
    expect(hasAuthModule).toBe(true);
  });

  it('should include HealthModule in the production module graph', () => {
    const imports = Reflect.getMetadata('imports', AppModule) as unknown[];

    expect(imports).toContain(HealthModule);
  });

  it('should include ThrottlerModule in imports', () => {
    const imports = Reflect.getMetadata('imports', AppModule);
    const hasThrottlerModule = imports.some((imp: any) => {
      if (typeof imp === 'function') return imp.name === 'ThrottlerModule';
      if (imp && imp.module) return imp.module.name === 'ThrottlerModule';
      return false;
    });
    expect(hasThrottlerModule).toBe(true);
  });

  it('should include QueueModule in imports (forRoot dynamic module)', () => {
    const imports = Reflect.getMetadata('imports', AppModule);
    const hasQueueModule = imports.some((imp: any) => {
      if (typeof imp === 'function') return imp.name === 'QueueModule';
      if (imp && imp.module) return imp.module.name === 'QueueModule';
      return false;
    });
    expect(hasQueueModule).toBe(true);
  });
});
