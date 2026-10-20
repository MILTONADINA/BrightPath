import { Test, TestingModule } from '@nestjs/testing';
import { AppVersionController } from './app-version.controller';
import { ConfigService } from '@nestjs/config';
import * as helpers from './app-version.helpers';
import { VersionCheckQueryDto } from './app-version-check-query.dto';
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
            // Versions return '1.0.0'; URL keys return undefined so the
            // helper falls back to defaultStoreUrl.
            get: jest.fn((key: string, def?: unknown) => {
              if (key === 'APP_STORE_URL_IOS') {
                return 'https://apps.apple.com/ke/app/brightpath/id1234567890';
              }
              if (key.startsWith('APP_STORE_URL_')) return undefined;
              if (key.startsWith('APP_VERSION_')) return '1.0.0';
              return def;
            }),
          },
        },
      ],
    }).compile();

    controller = module.get<AppVersionController>(AppVersionController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have version check methods', () => {
    const methods = Object.getOwnPropertyNames(
      Object.getPrototypeOf(controller),
    );
    expect(methods.length).toBeGreaterThan(1);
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

    it('handles unknown/garbage platform', () => {
      const result = controller.versionCheck({
        platform: 'blackberry',
        currentVersion: '1.0.0',
      });
      // unknown → default URL
      expect(result.updateUrl).toContain('vercel.app');
    });

    it('DTO rejects empty/malformed client versions and accepts strict ones', async () => {
      const errs = async (v: unknown) =>
        validate(plainToInstance(VersionCheckQueryDto, { currentVersion: v }));
      for (const bad of ['', '1.2', '1.2.3-beta', 'v1', undefined]) {
        expect((await errs(bad)).length).toBeGreaterThan(0);
      }
      expect(await errs('1.2.3')).toHaveLength(0);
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

    it('normalizePlatform handles null raw (L122 arm=1)', () => {
      expect(helpers.normalizePlatform(null)).toBe('unknown');
    });

    it('normalizePlatform handles undefined raw (L122 arm=1)', () => {
      expect(helpers.normalizePlatform(undefined)).toBe('unknown');
    });

    it('compareSemver rejects null version strings', () => {
      expect(() => helpers.compareSemver(null as any, null as any)).toThrow();
    });

    it('compareSemver rejects missing version parts', () => {
      expect(() => helpers.compareSemver('1', '1')).toThrow();
    });

    it('compareSemver rejects empty version strings', () => {
      expect(() => helpers.compareSemver('', '')).toThrow();
    });
  });

  describe('helpers (real functions, no swallowed errors)', () => {
    it('defaultStoreUrl returns the per-platform store URL', () => {
      expect(helpers.defaultStoreUrl('android')).toContain('play.google.com');
      expect(helpers.defaultStoreUrl('ios')).toContain('vercel.app');
      expect(helpers.defaultStoreUrl('windows')).toContain(
        'apps.microsoft.com',
      );
      expect(helpers.defaultStoreUrl('macos')).toContain('vercel.app');
    });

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
