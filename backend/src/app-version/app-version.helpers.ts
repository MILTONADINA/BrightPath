import { ConfigService } from '@nestjs/config';

export type AppPlatform = 'android' | 'ios' | 'windows' | 'macos' | 'unknown';

/**
 * Helpers extracted from AppVersionController to keep controller under 150 lines.
 */

export function normalizePlatform(raw: string): AppPlatform {
  const allowed: AppPlatform[] = ['android', 'ios', 'windows', 'macos'];
  const lower = (raw ?? '').toLowerCase() as AppPlatform;
  return allowed.includes(lower) ? lower : 'unknown';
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

  const currentVersion = config.get<string>(`${prefix}_CURRENT`) ?? '1.0.0';
  const minimumVersion = config.get<string>(`${prefix}_MINIMUM`) ?? '1.0.0';

  const storeUrlKey = `APP_STORE_URL_${platform.toUpperCase()}`;
  const updateUrl =
    config.get<string>(storeUrlKey) ?? defaultStoreUrl(platform);

  return { currentVersion, minimumVersion, updateUrl };
}

export function defaultStoreUrl(platform: AppPlatform): string {
  switch (platform) {
    case 'android':
      return 'https://play.google.com/store/apps/details?id=school.brightpath.brightpath';
    case 'ios':
      return 'https://apps.apple.com/app/brightpath/id0000000000';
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
  const parse = (v: string): [number, number, number] => {
    const parts = (v ?? '0.0.0').split('.').map((x) => parseInt(x, 10) || 0);
    return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
  };

  const [aMaj, aMin, aPat] = parse(a);
  const [bMaj, bMin, bPat] = parse(b);

  if (aMaj !== bMaj) return aMaj - bMaj;
  if (aMin !== bMin) return aMin - bMin;
  return aPat - bPat;
}
