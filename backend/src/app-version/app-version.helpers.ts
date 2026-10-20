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
const MOBILE_PLATFORMS: AppPlatform[] = ['android', 'ios'];

/**
 * Helpers extracted from AppVersionController to keep controller under 150 lines.
 */

export function normalizePlatform(raw?: string | null): AppPlatform {
  const lower = (raw ?? '').toLowerCase();
  return APP_VERSION_PLATFORMS.find((p) => p === lower) ?? 'unknown';
}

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
  if (currentRaw !== undefined && !currentSetting) {
    throw new Error(
      `${prefix}_CURRENT must use strict MAJOR.MINOR.PATCH format`,
    );
  }
  if (minimumRaw !== undefined && !minimumSetting) {
    throw new Error(
      `${prefix}_MINIMUM must use strict MAJOR.MINOR.PATCH format`,
    );
  }
  if (
    production &&
    MOBILE_PLATFORMS.includes(platform) &&
    (!currentSetting || !minimumSetting)
  ) {
    throw new Error(
      `${prefix}_CURRENT and ${prefix}_MINIMUM are required in production`,
    );
  }

  const currentVersion = currentSetting || '1.0.0';
  const minimumVersion = minimumSetting || '1.0.0';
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
  switch (platform) {
    case 'android':
      return 'https://play.google.com/store/apps/details?id=school.brightpath.brightpath';
    case 'ios':
      return 'https://marketing-plum-sigma.vercel.app/download';
    case 'windows':
      return 'https://apps.microsoft.com/store/detail/brightpath/0000';
    default:
      return 'https://marketing-plum-sigma.vercel.app/download';
  }
}

/**
 * Compares two semver strings.
 * Returns negative if a < b, 0 if equal, positive if a > b.
 */
export function compareSemver(a: string, b: string): number {
  const parse = (v: string): [bigint, bigint, bigint] => {
    assertStrictVersion(v, 'version');
    return v.split('.').map((part) => BigInt(part)) as [bigint, bigint, bigint];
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
