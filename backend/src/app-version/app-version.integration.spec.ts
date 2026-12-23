/**
 * App Version Check Contract Integration Tests
 *
 * Verifies the version-check API contract consumed by the Flutter native app
 * on every launch to determine whether an update is available or forced:
 *
 *   - GET /api/v1/app/version-check returns the expected response shape
 *   - platform-specific version info is returned when platform= is provided
 *   - `platform` is required and must be one of the advertised enum values;
 *     anything else (including an omitted platform) is rejected with 400
 *   - isForceUpdate flag is computed correctly from server-side semver comparison
 *   - The endpoint is PUBLIC — no authentication token is required
 *
 * Strategy:
 *   - Build a minimal NestJS TestingModule with AppVersionController only
 *   - Provide a mock ConfigService to control version environment variables
 *   - Drive requests with supertest
 *   - No auth guard to override — the endpoint has no guard by design
 */

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import request = require('supertest');
import { configureApp } from '../app-setup';
import { AppVersionController } from './app-version.controller';
import {
  VersionCheckErrorDetailDto,
  VersionCheckErrorMetaDto,
  VersionCheckErrorResponseDto,
} from './app-version-response.dto';
import { APP_VERSION_PLATFORMS } from './app-version-check-query.dto';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';

// Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
process.env.TRUST_PROXY_HOPS = '0';
process.env.API_PUBLIC_URL = 'https://api.example.test';

// ── Helpers ────────────────────────────────────────────────────────────────

/** Maps the env-var key structure expected by AppVersionController */
function buildConfigServiceMock(
  overrides: Partial<Record<string, string>> = {},
): { get: jest.Mock } {
  const defaults: Record<string, string> = {
    APP_VERSION_ANDROID_CURRENT: '2.3.0',
    APP_VERSION_ANDROID_MINIMUM: '2.0.0',
    APP_STORE_URL_ANDROID:
      'https://play.google.com/store/apps/details?id=school.brightpath.brightpath',
    APP_VERSION_IOS_CURRENT: '2.3.0',
    APP_VERSION_IOS_MINIMUM: '2.1.0',
    APP_STORE_URL_IOS: 'https://apps.apple.com/ke/app/brightpath/id1234567890',
    APP_VERSION_WINDOWS_CURRENT: '2.2.0',
    APP_VERSION_WINDOWS_MINIMUM: '2.0.0',
    APP_STORE_URL_WINDOWS:
      'https://apps.microsoft.com/store/detail/brightpath/0000',
    APP_VERSION_MACOS_CURRENT: '2.2.0',
    APP_VERSION_MACOS_MINIMUM: '2.0.0',
    APP_STORE_URL_MACOS: 'https://marketing-plum-sigma.vercel.app/download',
    APP_VERSION_UNKNOWN_CURRENT: '1.0.0',
    APP_VERSION_UNKNOWN_MINIMUM: '1.0.0',
    APP_STORE_URL_UNKNOWN: 'https://marketing-plum-sigma.vercel.app/download',
    ...overrides,
  };

  return {
    get: jest
      .fn()
      .mockImplementation((key: string) => defaults[key] ?? undefined),
  };
}

// ── Test suite ─────────────────────────────────────────────────────────────

describe('App version check contract integration (GET /api/v1/app/version-check)', () => {
  // CI can be noticeably slower than local when this spec runs after
  // hundreds of other suites under --maxWorkers=2. 60s gives the first
  // request enough headroom for a cold supertest connection on a busy
  // worker without changing real behavior.
  jest.setTimeout(60000);
  let app: INestApplication;
  let mockConfig: ReturnType<typeof buildConfigServiceMock>;

  beforeAll(async () => {
    mockConfig = buildConfigServiceMock();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppVersionController],
      providers: [
        { provide: ConfigService, useValue: mockConfig },
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    }).compile();

    app = module.createNestApplication();
    // The exact production pipeline (ValidationPipe flags AND its
    // exceptionFactory, global prefix) — not a re-read or a copy of it.
    configureApp(app, { skipCors: true });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    // Don't call jest.clearAllMocks() — it wipes the ConfigService.get
    // implementation that the already-compiled Nest module is holding,
    // causing subsequent tests to get undefined from every get() call.
    // We only care about resetting call history, which doesn't require
    // clearing implementations. Tests that override specific env vars
    // do so explicitly via mockConfig.get.mockImplementation() at the
    // top of their block.
    mockConfig.get.mockClear();
    // Restore the default env after tests that override specific keys.
    mockConfig.get.mockImplementation((key: string) =>
      buildConfigServiceMock().get(key),
    );
  });

  // ── 1. Endpoint is public (no auth required) ─────────────────────────

  describe('endpoint is public — no authentication required', () => {
    it('returns 200 without any Authorization header (Flutter calls this before login)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '2.3.0' })
        // Deliberately no Authorization header
        .expect(200);

      expect(res.body.success).toBe(true);
    });

    it('returns 200 when Authorization header is present but invalid (should not block public endpoint)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '2.3.0' })
        .set('Authorization', 'Bearer invalid-token')
        .expect(200);

      expect(res.body.success).toBe(true);
    });
  });

  // ── 2. Response shape contract ────────────────────────────────────────

  describe('response shape', () => {
    it('returns { currentVersion, minimumVersion, updateUrl, isForceUpdate } fields', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '2.3.0' })
        .expect(200);

      const data = res.body.data;
      expect(typeof data.currentVersion).toBe('string');
      expect(typeof data.minimumVersion).toBe('string');
      expect(typeof data.updateUrl).toBe('string');
      expect(typeof data.isForceUpdate).toBe('boolean');
    });

    it('response is wrapped in the standard envelope { success: true, data, meta }', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'ios', currentVersion: '2.3.0' })
        .expect(200);

      expect(res.body).toMatchObject({
        success: true,
        data: expect.objectContaining({
          currentVersion: expect.any(String),
          minimumVersion: expect.any(String),
          updateUrl: expect.any(String),
          isForceUpdate: expect.any(Boolean),
        }),
      });
      expect(res.body.meta).toBeDefined();
      expect(typeof res.body.meta.timestamp).toBe('string');
    });

    it('currentVersion and minimumVersion follow semver format (MAJOR.MINOR.PATCH)', async () => {
      const semverRegex = /^\d+\.\d+\.\d+$/;

      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '2.3.0' })
        .expect(200);

      expect(res.body.data.currentVersion).toMatch(semverRegex);
      expect(res.body.data.minimumVersion).toMatch(semverRegex);
    });

    it('updateUrl is a non-empty string (store or download URL)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '2.3.0' })
        .expect(200);

      expect(res.body.data.updateUrl.length).toBeGreaterThan(0);
    });
  });

  // ── 3. Platform-specific version info ─────────────────────────────────

  describe('GET /api/v1/app/version-check?platform=android — platform-specific info', () => {
    it('returns android-specific currentVersion and updateUrl for platform=android', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '2.3.0' })
        .expect(200);

      expect(res.body.data.currentVersion).toBe('2.3.0');
      expect(res.body.data.updateUrl).toContain('play.google.com');
    });

    it('returns ios-specific currentVersion and updateUrl for platform=ios', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'ios', currentVersion: '2.3.0' })
        .expect(200);

      expect(res.body.data.currentVersion).toBe('2.3.0');
      expect(res.body.data.updateUrl).toContain('apps.apple.com');
    });

    it('returns windows-specific info for platform=windows', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'windows', currentVersion: '2.2.0' })
        .expect(200);

      expect(res.body.data.currentVersion).toBe('2.2.0');
      expect(res.body.data.updateUrl).toContain('apps.microsoft.com');
    });

    it('platform matching is case-insensitive (ANDROID == android)', async () => {
      const lowerRes = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '2.3.0' })
        .expect(200);

      const upperRes = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'ANDROID', currentVersion: '2.3.0' })
        .expect(200);

      expect(lowerRes.body.data.currentVersion).toBe(
        upperRes.body.data.currentVersion,
      );
      expect(lowerRes.body.data.updateUrl).toBe(upperRes.body.data.updateUrl);
    });
  });

  describe('every advertised platform is accepted over HTTP in any letter case', () => {
    const variants = (p: string): string[] => [
      p,
      p.toUpperCase(),
      p.charAt(0).toUpperCase() + p.slice(1),
    ];

    // Literal list on purpose: iterating the production constant would drop
    // a platform's HTTP test together with the platform itself.
    const DOCUMENTED = ['android', 'ios', 'windows', 'macos', 'unknown'];

    it('the documented platform list equals APP_VERSION_PLATFORMS', () => {
      expect([...APP_VERSION_PLATFORMS]).toEqual(DOCUMENTED);
    });

    it.each(DOCUMENTED)(
      'platform=%s: lowercase, UPPER and Capitalised return the same 200 body',
      async (platform) => {
        const bodies = [];
        for (const variant of variants(platform)) {
          const res = await request(app.getHttpServer())
            .get('/api/v1/app/version-check')
            .query({ platform: variant, currentVersion: '2.3.0' })
            .expect(200);
          bodies.push(res.body.data);
        }
        expect(bodies[1]).toEqual(bodies[0]);
        expect(bodies[2]).toEqual(bodies[0]);
      },
    );
  });

  // ── 4. isForceUpdate semver comparison ────────────────────────────────

  describe('isForceUpdate computed from semver comparison', () => {
    it('isForceUpdate is false when client version equals the minimum version', async () => {
      // android minimum is 2.0.0 — client sends exactly 2.0.0
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '2.0.0' })
        .expect(200);

      expect(res.body.data.isForceUpdate).toBe(false);
    });

    it('isForceUpdate is false when client version is above the minimum', async () => {
      // android minimum is 2.0.0, client sends 2.3.0
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '2.3.0' })
        .expect(200);

      expect(res.body.data.isForceUpdate).toBe(false);
    });

    it('isForceUpdate is true when client version is below the minimum', async () => {
      // android minimum is 2.0.0; client sends 1.9.9 — must update
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '1.9.9' })
        .expect(200);

      expect(res.body.data.isForceUpdate).toBe(true);
    });

    it('isForceUpdate is true when client is on an ancient major version', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '0.1.0' })
        .expect(200);

      expect(res.body.data.isForceUpdate).toBe(true);
    });

    it('isForceUpdate is false when client version exceeds the minimum (patch version higher)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '2.0.5' })
        .expect(200);

      expect(res.body.data.isForceUpdate).toBe(false);
    });

    it('isForceUpdate is false for a future version beyond current (forward-compatible)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '99.0.0' })
        .expect(200);

      expect(res.body.data.isForceUpdate).toBe(false);
    });
  });

  // ── 5. Unknown platform value / invalid platform rejection ────────────────────────────

  describe('advertised `unknown` platform value and invalid platform rejection', () => {
    it('the advertised `unknown` platform value returns 200 with the generic response', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'unknown', currentVersion: '1.0.0' })
        .expect(200);

      // Should still return the standard shape — not crash
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveProperty('currentVersion');
      expect(res.body.data.updateUrl).toContain(
        'marketing-plum-sigma.vercel.app/download',
      );
    });

    it.each(['fridge', 'blackberry', '', 'x'.repeat(33)])(
      'platform outside the advertised enum %p is rejected with 400',
      async (platform) => {
        const res = await request(app.getHttpServer())
          .get('/api/v1/app/version-check')
          .query({ platform, currentVersion: '1.0.0' })
          .expect(400);
        expect(res.status).toBe(400);
      },
    );

    it('omitted platform is rejected with 400, not silently mapped to the unknown fallback minimum', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ currentVersion: '1.0.0' })
        .expect(400);
      expect(res.status).toBe(400);
    });

    it('repeated platform (array form) is rejected with 400, not a 500 from toLowerCase', async () => {
      const res = await request(app.getHttpServer())
        .get(
          '/api/v1/app/version-check?platform=android&platform=ios&currentVersion=1.0.0',
        )
        .expect(400);
      expect(res.status).toBe(400);
    });

    it('bracketed platform[]=android is rejected with 400, not coerced to a string', async () => {
      const res = await request(app.getHttpServer())
        .get(
          '/api/v1/app/version-check?platform[]=android&currentVersion=1.0.0',
        )
        .expect(400);
      expect(res.status).toBe(400);
    });

    it('platform repeated with the same value is rejected with 400', async () => {
      const res = await request(app.getHttpServer())
        .get(
          '/api/v1/app/version-check?platform=android&platform=android&currentVersion=1.0.0',
        )
        .expect(400);
      expect(res.status).toBe(400);
    });

    it.each([' android', 'android ', 'android\n', ' ios', '\tios'])(
      'platform with surrounding whitespace %p is not trimmed and is rejected with 400',
      async (platform) => {
        const res = await request(app.getHttpServer())
          .get('/api/v1/app/version-check')
          .query({ platform, currentVersion: '1.0.0' })
          .expect(400);
        expect(res.status).toBe(400);
      },
    );

    it('repeated currentVersion (array form) is rejected with 400', async () => {
      const res = await request(app.getHttpServer())
        .get(
          '/api/v1/app/version-check?platform=android&currentVersion=1.0.0&currentVersion=2.0.0',
        )
        .expect(400);
      expect(res.status).toBe(400);
    });

    it('a malformed currentVersion returns the strict MAJOR.MINOR.PATCH message', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '1.2' })
        .expect(400);
      expect(JSON.stringify(res.body)).toContain(
        'currentVersion must use strict MAJOR.MINOR.PATCH format',
      );
    });

    it('a valid-format currentVersion longer than 32 characters is rejected with 400', async () => {
      const longVersion = `1.2.${'9'.repeat(30)}`;
      expect(longVersion.length).toBeGreaterThan(32);
      await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: longVersion })
        .expect(400);
    });

    it('a currentVersion of exactly 33 characters is rejected with 400', async () => {
      const edge = `1.2.${'9'.repeat(29)}`;
      expect(edge).toHaveLength(33);
      await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: edge })
        .expect(400);
    });

    it('a currentVersion of exactly 32 characters is accepted', async () => {
      const edge = `1.2.${'9'.repeat(28)}`;
      expect(edge).toHaveLength(32);
      await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: edge })
        .expect(200);
    });

    it('an unknown query parameter is rejected with 400 (forbidNonWhitelisted)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '1.0.0', extra: 'x' })
        .expect(400);
      expect(res.status).toBe(400);
    });

    it('a 400 carries the typed failure envelope documented in OpenAPI', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'fridge', currentVersion: '1.0.0' })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.data).toBeNull();
      expect(res.body.error.code).toBe('VALIDATION.FIELD_INVALID');
      expect(res.body.error.message).toBe('Validation failed');
      expect(res.body.error.request_id).toEqual(expect.any(String));
      expect(res.body.error.details.fields).toEqual([
        expect.objectContaining({ path: 'platform', constraint: 'isIn' }),
      ]);
      expect(res.body.meta).toEqual({
        timestamp: expect.any(String),
        path: '/api/v1/app/version-check',
        method: 'GET',
      });

      // Every top-level and error member of the real body is documented.
      const documented = (target: object): string[] =>
        (
          (Reflect.getMetadata(
            'swagger/apiModelPropertiesArray',
            target,
          ) as string[]) ?? []
        ).map((key) => key.replace(/^:/, ''));
      expect(documented(VersionCheckErrorResponseDto.prototype).sort()).toEqual(
        Object.keys(res.body).sort(),
      );
      // `errors` is the documented legacy member and is absent for DTO validation.
      expect(Object.keys(res.body.error).sort()).toEqual(
        documented(VersionCheckErrorDetailDto.prototype)
          .filter((key) => key !== 'errors')
          .sort(),
      );
      expect(Object.keys(res.body.meta).sort()).toEqual(
        documented(VersionCheckErrorMetaDto.prototype).sort(),
      );
    });

    it('missing currentVersion query param is rejected with 400, not coerced to 0.0.0', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android' })
        .expect(400);
      expect(res.status).toBe(400);
    });

    it.each([
      '1.2',
      '1.2.3-beta',
      'v1',
      'abc',
      '',
      '01.2.3',
      '1.2.3.4',
      'v1.2.3',
      ' 1.2.3',
      'x1.2.3',
      '1.2.3abc',
      '1.2.3\n',
      '1.02.3',
      '1.2.03',
    ])(
      'malformed currentVersion %p is rejected with 400, not 500',
      async (currentVersion) => {
        const res = await request(app.getHttpServer())
          .get('/api/v1/app/version-check')
          .query({ platform: 'android', currentVersion })
          .expect(400);
        expect(res.status).toBe(400);
      },
    );
  });

  describe('multi-digit components and separators of currentVersion', () => {
    it.each(['1.10.0', '10.0.0', '1.0.10', '10.10.10'])(
      'valid multi-digit currentVersion %p is accepted',
      async (currentVersion) => {
        const res = await request(app.getHttpServer())
          .get('/api/v1/app/version-check')
          .query({ platform: 'android', currentVersion })
          .expect(200);
        expect(res.status).toBe(200);
      },
    );

    it.each(['1x2.3', '1.2x3', '1x2x3', '1,2,3', '1-2-3', '1 2 3'])(
      'currentVersion with a non-dot separator %p is rejected with 400',
      async (currentVersion) => {
        const res = await request(app.getHttpServer())
          .get('/api/v1/app/version-check')
          .query({ platform: 'android', currentVersion })
          .expect(400);
        expect(res.status).toBe(400);
      },
    );

    it('compares minor numerically, not lexically (1.10.0 is above a 1.9.0 minimum)', async () => {
      mockConfig.get.mockImplementation((key: string) =>
        key === 'APP_VERSION_ANDROID_MINIMUM'
          ? '1.9.0'
          : key === 'APP_VERSION_ANDROID_CURRENT'
            ? '2.0.0'
            : key === 'APP_STORE_URL_ANDROID'
              ? 'https://store.example.test/android'
              : undefined,
      );
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '1.10.0' })
        .expect(200);
      expect(res.body.data.isForceUpdate).toBe(false);
    });
  });

  describe('server misconfiguration surfaces as a documented 500', () => {
    it('a MINIMUM above CURRENT returns 500 with the failure envelope, not 200', async () => {
      mockConfig.get.mockImplementation((key: string) =>
        key === 'APP_VERSION_ANDROID_MINIMUM'
          ? '3.0.0'
          : key === 'APP_VERSION_ANDROID_CURRENT'
            ? '2.0.0'
            : undefined,
      );
      const res = await request(app.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '1.0.0' })
        .expect(500);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INTERNAL_SERVER_ERROR');
    });

    it('the 500, 429 and 503 responses are documented with the failure envelope', () => {
      const responses = Reflect.getMetadata(
        'swagger/apiResponse',
        AppVersionController.prototype.versionCheck,
      ) as Record<string, { type?: unknown }>;
      for (const status of ['400', '429', '500', '503']) {
        expect(responses[status]?.type).toBe(VersionCheckErrorResponseDto);
      }
    });
  });

  // ── 6. Absent environment variables ──────────────────────────────────

  describe('version settings that are not configured', () => {
    it('answers 500 rather than advertising a built-in version or store', async () => {
      const emptyConfig = { get: jest.fn().mockReturnValue(undefined) };

      const moduleRef = await Test.createTestingModule({
        controllers: [AppVersionController],
        providers: [
          { provide: ConfigService, useValue: emptyConfig },
          { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
          { provide: APP_FILTER, useClass: HttpExceptionFilter },
        ],
      }).compile();

      const testApp = moduleRef.createNestApplication();
      // Production pipeline (ValidationPipe + prefix), so a broken DTO fails here.
      configureApp(testApp, { skipCors: true });
      await testApp.init();

      const res = await request(testApp.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: '1.0.0' })
        .expect(500);

      expect(res.body.success).toBe(false);
      expect(res.body.data).toBeNull();

      await request(testApp.getHttpServer())
        .get('/api/v1/app/version-check')
        .query({ platform: 'android', currentVersion: 'not-a-version' })
        .expect(400);

      await testApp.close();
    });
  });
});
