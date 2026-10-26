import { ConfigService } from '@nestjs/config';
import {
  getVersionConfig,
  defaultStoreUrl,
  compareSemver,
} from './app-version.helpers';

describe('app-version.helpers', () => {
  describe('defaultStoreUrl', () => {
    it('returns Google Play URL for android', () => {
      expect(defaultStoreUrl('android')).toBe(
        'https://play.google.com/store/apps/details?id=school.brightpath.brightpath',
      );
    });
    it('returns App Store URL for ios', () => {
      expect(defaultStoreUrl('ios')).toBe(
        'https://marketing-plum-sigma.vercel.app/download',
      );
    });
    it('returns Microsoft Store URL for windows', () => {
      expect(defaultStoreUrl('windows')).toBe(
        'https://apps.microsoft.com/store/detail/brightpath/0000',
      );
    });
    it('returns marketing fallback for macos', () => {
      expect(defaultStoreUrl('macos')).toBe(
        'https://marketing-plum-sigma.vercel.app/download',
      );
    });
    it('returns marketing fallback for unknown', () => {
      expect(defaultStoreUrl('unknown')).toBe(
        'https://marketing-plum-sigma.vercel.app/download',
      );
    });
  });

  describe('getVersionConfig', () => {
    const mockConfig = (overrides: Record<string, string | undefined> = {}) =>
      ({
        get: jest.fn((key: string) => overrides[key]),
      }) as unknown as ConfigService;

    it('returns env values when present for android', () => {
      const config = mockConfig({
        APP_VERSION_ANDROID_CURRENT: '2.5.0',
        APP_VERSION_ANDROID_MINIMUM: '2.0.0',
        APP_STORE_URL_ANDROID: 'https://example.com/android',
      });
      const result = getVersionConfig(config, 'android');
      expect(result).toEqual({
        currentVersion: '2.5.0',
        minimumVersion: '2.0.0',
        updateUrl: 'https://example.com/android',
      });
    });

    it('returns env values when present for ios', () => {
      const config = mockConfig({
        APP_VERSION_IOS_CURRENT: '3.1.0',
        APP_VERSION_IOS_MINIMUM: '3.0.0',
        APP_STORE_URL_IOS: 'https://example.com/ios',
      });
      const result = getVersionConfig(config, 'ios');
      expect(result.currentVersion).toBe('3.1.0');
      expect(result.minimumVersion).toBe('3.0.0');
      expect(result.updateUrl).toBe('https://example.com/ios');
    });

    it('falls back to default version when env unset', () => {
      const result = getVersionConfig(mockConfig(), 'android');
      expect(result.currentVersion).toBe('1.0.0');
      expect(result.minimumVersion).toBe('1.0.0');
    });

    it.each([
      ['APP_VERSION_ANDROID_CURRENT', 'v2.0.0'],
      ['APP_VERSION_ANDROID_CURRENT', '2.0'],
      ['APP_VERSION_ANDROID_MINIMUM', '2.x.0'],
      ['APP_VERSION_ANDROID_MINIMUM', ''],
      ['APP_VERSION_ANDROID_CURRENT', ''],
      ['APP_VERSION_ANDROID_CURRENT', '   '],
      ['APP_VERSION_ANDROID_MINIMUM', '   '],
    ])('rejects malformed policy setting %s=%s', (key, value) => {
      const values = {
        APP_VERSION_ANDROID_CURRENT: '2.0.0',
        APP_VERSION_ANDROID_MINIMUM: '1.0.0',
        [key]: value,
      };
      expect(() => getVersionConfig(mockConfig(values), 'android')).toThrow(
        'strict MAJOR.MINOR.PATCH',
      );
    });

    it.each(['http://example.com/android', 'not a url', 'ftp://example.com/a'])(
      'rejects a non-HTTPS store URL %p',
      (url) => {
        expect(() =>
          getVersionConfig(
            mockConfig({ APP_STORE_URL_ANDROID: url }),
            'android',
          ),
        ).toThrow('APP_STORE_URL_ANDROID must be a valid HTTPS URL');
      },
    );

    it('trims surrounding whitespace from the store URL', () => {
      const result = getVersionConfig(
        mockConfig({
          APP_STORE_URL_ANDROID: '  https://example.com/android\n',
        }),
        'android',
      );
      expect(result.updateUrl).toBe('https://example.com/android');
    });

    it('falls back to the default store URL when it is only whitespace', () => {
      const result = getVersionConfig(
        mockConfig({ APP_STORE_URL_ANDROID: '   ' }),
        'android',
      );
      expect(result.updateUrl).toContain('play.google.com');
    });

    it('rejects a minimum newer than the current release', () => {
      const config = mockConfig({
        APP_VERSION_ANDROID_CURRENT: '2.4.9',
        APP_VERSION_ANDROID_MINIMUM: '2.5.0',
      });
      expect(() => getVersionConfig(config, 'android')).toThrow(
        'APP_VERSION_ANDROID_MINIMUM cannot exceed APP_VERSION_ANDROID_CURRENT',
      );
    });

    it('requires both mobile versions in production', () => {
      expect(() =>
        getVersionConfig(mockConfig({ NODE_ENV: 'production' }), 'android'),
      ).toThrow('are required in production');
    });

    it('rejects a missing or placeholder iOS listing in production', () => {
      const base = {
        NODE_ENV: 'production',
        APP_VERSION_IOS_CURRENT: '3.1.0',
        APP_VERSION_IOS_MINIMUM: '3.0.0',
      };
      expect(() => getVersionConfig(mockConfig(base), 'ios')).toThrow(
        'real HTTPS apps.apple.com listing',
      );
      expect(() =>
        getVersionConfig(
          mockConfig({
            ...base,
            APP_STORE_URL_IOS:
              'https://apps.apple.com/app/brightpath/id0000000000',
          }),
          'ios',
        ),
      ).toThrow('real HTTPS apps.apple.com listing');
    });

    it('preserves a valid production iOS policy and real listing', () => {
      const result = getVersionConfig(
        mockConfig({
          NODE_ENV: 'production',
          APP_VERSION_IOS_CURRENT: '3.1.0',
          APP_VERSION_IOS_MINIMUM: '3.0.0',
          APP_STORE_URL_IOS:
            'https://apps.apple.com/ke/app/brightpath/id1234567890',
        }),
        'ios',
      );
      expect(result).toEqual({
        currentVersion: '3.1.0',
        minimumVersion: '3.0.0',
        updateUrl: 'https://apps.apple.com/ke/app/brightpath/id1234567890',
      });
    });

    it('falls back to default store URL when APP_STORE_URL_* unset (windows)', () => {
      const result = getVersionConfig(mockConfig(), 'windows');
      expect(result.updateUrl).toBe(
        'https://apps.microsoft.com/store/detail/brightpath/0000',
      );
    });

    it('falls back to marketing site default for unknown platform when env unset', () => {
      const result = getVersionConfig(mockConfig(), 'unknown');
      expect(result.updateUrl).toBe(
        'https://marketing-plum-sigma.vercel.app/download',
      );
    });

    it('uppercases the platform name when reading env', () => {
      const config = mockConfig({
        APP_VERSION_MACOS_CURRENT: '1.5.2',
      });
      const result = getVersionConfig(config, 'macos');
      expect(result.currentVersion).toBe('1.5.2');
      expect(config.get as jest.Mock).toHaveBeenCalledWith(
        'APP_VERSION_MACOS_CURRENT',
      );
    });
  });

  describe('compareSemver', () => {
    it('returns 0 for equal versions', () => {
      expect(compareSemver('1.2.3', '1.2.3')).toBe(0);
    });

    it('returns negative when a < b on major', () => {
      expect(compareSemver('1.0.0', '2.0.0')).toBeLessThan(0);
    });

    it('returns positive when a > b on major', () => {
      expect(compareSemver('3.0.0', '2.0.0')).toBeGreaterThan(0);
    });

    it('returns negative when a < b on minor (major equal)', () => {
      expect(compareSemver('1.1.0', '1.2.0')).toBeLessThan(0);
    });

    it('returns positive when a > b on minor (major equal)', () => {
      expect(compareSemver('1.5.0', '1.4.0')).toBeGreaterThan(0);
    });

    it('returns negative when a < b on patch (major+minor equal)', () => {
      expect(compareSemver('1.2.3', '1.2.4')).toBeLessThan(0);
    });

    it('returns positive when a > b on patch (major+minor equal)', () => {
      expect(compareSemver('1.2.5', '1.2.4')).toBeGreaterThan(0);
    });

    it.each(['1', '1.2', '', '1.x.0', 'a.b.c', '01.2.3', '1.02.3', '1.2.03'])(
      'rejects non-strict version %s',
      (value) => {
        expect(() => compareSemver(value, '1.0.0')).toThrow(
          'strict MAJOR.MINOR.PATCH',
        );
      },
    );

    it('compares minor and patch numerically, not lexically', () => {
      expect(compareSemver('1.10.0', '1.9.0')).toBeGreaterThan(0);
      expect(compareSemver('1.0.10', '1.0.9')).toBeGreaterThan(0);
      expect(compareSemver('10.0.0', '9.0.0')).toBeGreaterThan(0);
    });

    it.each(['1.10.0', '10.0.0', '1.0.10', '10.10.10'])(
      'accepts multi-digit component version %s',
      (value) => {
        expect(compareSemver(value, value)).toBe(0);
      },
    );

    it.each(['1x2.3', '1.2x3', '1x2x3', '1,2,3', '1-2-3'])(
      'rejects non-dot separator version %s',
      (value) => {
        expect(() => compareSemver(value, '1.0.0')).toThrow(
          'strict MAJOR.MINOR.PATCH',
        );
      },
    );

    it('compares arbitrarily large numeric components without precision loss', () => {
      expect(
        compareSemver('9007199254740993.0.0', '9007199254740992.0.0'),
      ).toBeGreaterThan(0);
    });
  });
});
