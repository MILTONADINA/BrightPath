import { ConfigService } from '@nestjs/config';

/** Single source for the platform enum: the DTO, OpenAPI and helpers share it. */
export const APP_VERSION_PLATFORMS = [
  'android',
  'ios',
  'windows',
  'macos',
  'unknown',
] as const;

export type AppPlatform = (typeof APP_VERSION_PLATFORMS)[number];

export const STRICT_VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/**
 * Helpers extracted from AppVersionController to keep controller under 150 lines.
 */

export function getVersionConfig(
  config: ConfigService,
  platform: AppPlatform,
): {
  currentVersion: string;
  minimumVersion: string;
  updateUrl: string;
} {
  const prefix = `APP_VERSION_${platform.toUpperCase()}`;
  const production = config.get<string>('NODE_ENV') === 'production';
  const currentRaw = config.get<string>(`${prefix}_CURRENT`);
  const minimumRaw = config.get<string>(`${prefix}_MINIMUM`);
  const currentSetting = currentRaw?.trim();
  const minimumSetting = minimumRaw?.trim();
  if (!currentSetting) {
    throw new Error(
      `${prefix}_CURRENT must use strict MAJOR.MINOR.PATCH format`,
    );
  }
  if (!minimumSetting) {
    throw new Error(
      `${prefix}_MINIMUM must use strict MAJOR.MINOR.PATCH format`,
    );
  }
  const currentVersion = currentSetting;
  const minimumVersion = minimumSetting;
  assertStrictVersion(currentVersion, `${prefix}_CURRENT`);
  assertStrictVersion(minimumVersion, `${prefix}_MINIMUM`);
  if (compareSemver(minimumVersion, currentVersion) > 0) {
    throw new Error(`${prefix}_MINIMUM cannot exceed ${prefix}_CURRENT`);
  }

  const storeUrlKey = `APP_STORE_URL_${platform.toUpperCase()}`;
  const configuredUrl = config.get<string>(storeUrlKey)?.trim();
  const updateUrl = configuredUrl || defaultStoreUrl(platform);
  assertHttpsUrl(updateUrl, storeUrlKey);
  if (platform === 'ios' && production && !isRealIosStoreUrl(updateUrl)) {
    throw new Error(
      `${storeUrlKey} must be a real HTTPS apps.apple.com listing in production`,
    );
  }

  return { currentVersion, minimumVersion, updateUrl };
}

export function defaultStoreUrl(platform: AppPlatform): string {
  throw new Error(`APP_STORE_URL_${platform.toUpperCase()}_NOT_CONFIGURED`);
}

/**
 * Compares two semver strings.
 * Returns negative if a < b, 0 if equal, positive if a > b.
 */
export function compareSemver(a: string, b: string): number {
  const parse = (v: string): [bigint, bigint, bigint] => {
    const match = STRICT_VERSION.exec(v);
    if (!match) {
      throw new Error('version must use strict MAJOR.MINOR.PATCH format');
    }
    return [BigInt(match[1]), BigInt(match[2]), BigInt(match[3])];
  };

  const [aMaj, aMin, aPat] = parse(a);
  const [bMaj, bMin, bPat] = parse(b);

  if (aMaj !== bMaj) return aMaj < bMaj ? -1 : 1;
  if (aMin !== bMin) return aMin < bMin ? -1 : 1;
  if (aPat !== bPat) return aPat < bPat ? -1 : 1;
  return 0;
}

function assertStrictVersion(value: string, setting: string): void {
  if (!STRICT_VERSION.test(value)) {
    throw new Error(`${setting} must use strict MAJOR.MINOR.PATCH format`);
  }
}

function assertHttpsUrl(value: string, setting: string): void {
  try {
    if (new URL(value).protocol !== 'https:') throw new Error();
  } catch {
    throw new Error(`${setting} must be a valid HTTPS URL`);
  }
}

function isRealIosStoreUrl(value: string): boolean {
  const url = new URL(value);
  const match = url.pathname.match(/\/id(\d{6,})(?:\/|$)/);
  return url.hostname === 'apps.apple.com' && !!match && !/^0+$/.test(match[1]);
}
