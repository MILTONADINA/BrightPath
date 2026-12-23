import { Test, TestingModule } from '@nestjs/testing';
import { AppVersionController } from './app-version.controller';
import { ConfigService } from '@nestjs/config';
import * as helpers from './app-version.helpers';
import {
  APP_VERSION_PLATFORMS,
  VersionCheckQueryDto,
} from './app-version-check-query.dto';
import { VersionCheckErrorDetailDto } from './app-version-response.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

describe('AppVersionController', () => {
  let controller: AppVersionController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppVersionController],
      providers: [
        {
          provide: ConfigService,
          useValue: {
            // CURRENT and MINIMUM differ so the response mapping is pinned;
            // Every store address is an explicit synthetic setting.
            get: jest.fn((key: string, def?: unknown) => {
              if (key === 'APP_STORE_URL_IOS') {
                return 'https://apps.apple.com/ke/app/brightpath/id1234567890';
              }
              if (key === 'APP_STORE_URL_ANDROID') {
                return 'https://play.google.com/store/apps/details?id=school.brightpath.brightpath';
              }
              if (key === 'APP_STORE_URL_WINDOWS') {
                return 'https://apps.microsoft.com/store/detail/brightpath/0000';
              }
              if (key === 'APP_STORE_URL_MACOS') {
                return 'https://marketing-plum-sigma.vercel.app/download';
              }
              if (key.endsWith('_CURRENT')) return '2.0.0';
              if (key.endsWith('_MINIMUM')) return '1.5.0';
              return def;
            }),
          },
        },
      ],
    }).compile();

    controller = module.get<AppVersionController>(AppVersionController);
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  describe('versionCheck — proper invocation', () => {
    it('returns version info for android (force-update when current < minimum)', () => {
      const result = controller.versionCheck({
        platform: 'android',
        currentVersion: '0.5.0',
      });
      expect(result).toEqual(
        expect.objectContaining({
          currentVersion: expect.any(String),
          minimumVersion: expect.any(String),
          updateUrl: expect.stringContaining('play.google.com'),
          isForceUpdate: true,
        }),
      );
    });

    it('returns isForceUpdate=false when current >= minimum', () => {
      const result = controller.versionCheck({
        platform: 'android',
        currentVersion: '2.0.0',
      });
      expect(result.isForceUpdate).toBe(false);
    });

    it('maps server current/minimum exactly and never echoes the query', () => {
      expect(
        controller.versionCheck({
          platform: 'android',
          currentVersion: '1.4.9',
        }),
      ).toEqual({
        currentVersion: '2.0.0',
        minimumVersion: '1.5.0',
        updateUrl:
          'https://play.google.com/store/apps/details?id=school.brightpath.brightpath',
        isForceUpdate: true,
      });
    });

    it('is not a forced update when the client is exactly at the minimum', () => {
      const result = controller.versionCheck({
        platform: 'android',
        currentVersion: '1.5.0',
      });
      expect(result.isForceUpdate).toBe(false);
      expect(result.minimumVersion).toBe('1.5.0');
    });

    it('compares the client against the minimum, not the server current', () => {
      // 1.9.0 is above minimum (1.5.0) but below current (2.0.0).
      const result = controller.versionCheck({
        platform: 'android',
        currentVersion: '1.9.0',
      });
      expect(result.isForceUpdate).toBe(false);
    });

    it('handles ios platform', () => {
      const result = controller.versionCheck({
        platform: 'ios',
        currentVersion: '1.0.0',
      });
      expect(result.updateUrl).toContain('apple.com');
    });

    it('handles windows platform', () => {
      const result = controller.versionCheck({
        platform: 'windows',
        currentVersion: '1.0.0',
      });
      expect(result.updateUrl).toContain('microsoft.com');
    });

    it('handles macos platform', () => {
      const result = controller.versionCheck({
        platform: 'macos',
        currentVersion: '1.0.0',
      });
      // macOS falls through to marketing default
      expect(result.updateUrl).toContain('vercel.app');
    });

    it('DTO accepts exactly the documented platforms', async () => {
      expect([...APP_VERSION_PLATFORMS]).toEqual([
        'android',
        'ios',
        'windows',
        'macos',
        'unknown',
      ]);
      for (const platform of APP_VERSION_PLATFORMS) {
        const errors = await validate(
          plainToInstance(VersionCheckQueryDto, {
            platform,
            currentVersion: '1.2.3',
          }),
        );
        expect(errors).toHaveLength(0);
      }
    });

    it.each(['01.2.3', '1.02.3', '1.2.03'])(
      'DTO rejects leading-zero version %s',
      async (currentVersion) => {
        const [e] = await validate(
          plainToInstance(VersionCheckQueryDto, {
            platform: 'android',
            currentVersion,
          }),
        );
        expect(e?.property).toBe('currentVersion');
        expect(Object.keys(e?.constraints ?? {})).toEqual(['matches']);
      },
    );

    it.each([' android', 'android ', 'android\n', '\tandroid'])(
      'DTO does not trim platform: %j is rejected',
      async (platform) => {
        const [e] = await validate(
          plainToInstance(VersionCheckQueryDto, {
            platform,
            currentVersion: '1.2.3',
          }),
        );
        expect(e?.property).toBe('platform');
        expect(Object.keys(e?.constraints ?? {})).toEqual(['isIn']);
      },
    );

    it('DTO rejects an unknown query parameter under the production pipe flags', async () => {
      const [e] = await validate(
        plainToInstance(VersionCheckQueryDto, {
          platform: 'android',
          currentVersion: '1.2.3',
          debug: '1',
        }),
        { whitelist: true, forbidNonWhitelisted: true },
      );
      expect(e?.property).toBe('debug');
      expect(Object.keys(e?.constraints ?? {})).toEqual([
        'whitelistValidation',
      ]);
    });

    it('documented 400 example uses the real class-validator isIn message', async () => {
      const [e] = await validate(
        plainToInstance(VersionCheckQueryDto, {
          platform: 'fridge',
          currentVersion: '1.2.3',
        }),
      );
      const meta = Reflect.getMetadata(
        'swagger/apiModelPropertiesArray',
        VersionCheckErrorDetailDto.prototype,
      ) as string[];
      expect(meta).toContain(':details');
      const prop = Reflect.getMetadata(
        'swagger/apiModelProperties',
        VersionCheckErrorDetailDto.prototype,
        'details',
      ) as { example: { fields: { message: string }[] } };
      expect(prop.example.fields[0].message).toBe(e.constraints?.isIn);
    });

    it('DTO rejects a non-string platform instead of stringifying it (typeof guard)', async () => {
      // A one-element array would pass IsIn if the transform used String().
      for (const platform of [['android'], [], { 0: 'android' }, 1, null]) {
        const [e] = await validate(
          plainToInstance(VersionCheckQueryDto, {
            platform,
            currentVersion: '1.2.3',
          }),
        );
        expect(e?.property).toBe('platform');
        expect(Object.keys(e?.constraints ?? {})).toContain('isIn');
      }
    });

    it('DTO reports the rule that fired for each bad input and accepts strict ones', async () => {
      const run = async (input: Record<string, unknown>) =>
        validate(plainToInstance(VersionCheckQueryDto, input));
      const rule = async (input: Record<string, unknown>) => {
        const [e] = await run(input);
        return e ? [e.property, Object.keys(e.constraints ?? {})] : null;
      };
      for (const bad of ['', '1.2', '1.2.3-beta', 'v1', undefined]) {
        expect(
          await rule({ platform: 'android', currentVersion: bad }),
        ).toEqual(['currentVersion', expect.arrayContaining(['matches'])]);
      }
      expect(
        await rule({
          platform: 'android',
          currentVersion: `1.2.${'9'.repeat(30)}`,
        }),
      ).toEqual(['currentVersion', ['maxLength']]);
      expect(
        await rule({
          platform: 'android',
          currentVersion: `1.2.${'9'.repeat(29)}`,
        }),
      ).toEqual(['currentVersion', ['maxLength']]);
      expect(
        await run({
          platform: 'android',
          currentVersion: `1.2.${'9'.repeat(28)}`,
        }),
      ).toHaveLength(0);
      for (const bad of ['v1.2.3', ' 1.2.3', 'x1.2.3']) {
        expect(
          await rule({ platform: 'android', currentVersion: bad }),
        ).toEqual(['currentVersion', ['matches']]);
      }
      expect(await rule({ currentVersion: '1.2.3' })).toEqual([
        'platform',
        ['isIn'],
      ]);
      expect(
        await rule({ platform: 'fridge', currentVersion: '1.2.3' }),
      ).toEqual(['platform', ['isIn']]);
      expect(
        await run({ platform: 'ANDROID', currentVersion: '1.2.3' }),
      ).toHaveLength(0);
    });

    it('returns the response DTO shape', () => {
      const result = controller.versionCheck({
        platform: 'android',
        currentVersion: '1.5.0',
      });
      expect(result).toEqual(
        expect.objectContaining({
          currentVersion: expect.any(String),
          minimumVersion: expect.any(String),
          updateUrl: expect.any(String),
          isForceUpdate: expect.any(Boolean),
        }),
      );
    });
  });

  describe('nullish fallback branches', () => {
    // Helpers live in app-version.helpers.ts as plain functions (extracted
    // from the controller in the Gap 5 split). Import-and-call them here
    // instead of reaching into the controller instance.

    it('compareSemver rejects null version strings', () => {
      expect(() =>
        Reflect.apply(helpers.compareSemver, undefined, [null, null]),
      ).toThrow();
    });

    it('compareSemver rejects missing version parts', () => {
      expect(() => helpers.compareSemver('1', '1')).toThrow();
    });

    it('compareSemver rejects empty version strings', () => {
      expect(() => helpers.compareSemver('', '')).toThrow();
    });
  });

  describe('helpers (real functions, no swallowed errors)', () => {
    it.each(['android', 'ios', 'windows', 'macos', 'unknown'] as const)(
      'defaultStoreUrl refuses instead of naming a built-in %s store',
      (platform) => {
        expect(() => helpers.defaultStoreUrl(platform)).toThrow(
          `APP_STORE_URL_${platform.toUpperCase()}_NOT_CONFIGURED`,
        );
      },
    );

    it('compareSemver orders strict versions', () => {
      expect(helpers.compareSemver('1.0.0', '1.0.0')).toBe(0);
      expect(helpers.compareSemver('2.0.0', '1.5.3')).toBeGreaterThan(0);
      expect(helpers.compareSemver('1.5.0', '1.5.3')).toBeLessThan(0);
    });

    it.each([
      ['1', '1.0.0'],
      ['', '0.0.0'],
      ['1.2', '1.2.0'],
      ['2', '1.5.3'],
    ])('compareSemver rejects non-strict %p', (a, b) => {
      expect(() => helpers.compareSemver(a, b)).toThrow(
        'strict MAJOR.MINOR.PATCH',
      );
    });
  });
});
