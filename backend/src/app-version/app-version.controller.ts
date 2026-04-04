import { Controller, Get, Query, HttpCode, HttpStatus } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
} from '@nestjs/swagger';
import { IsEnum, IsString } from 'class-validator';
import { ConfigService } from '@nestjs/config';

// ---------------------------------------------------------------------------
// Query DTO
// ---------------------------------------------------------------------------

export type AppPlatform = 'android' | 'ios' | 'windows' | 'macos' | 'unknown';

// ---------------------------------------------------------------------------
// Response DTO (also used as Swagger schema)
// ---------------------------------------------------------------------------

export class VersionCheckResponseDto {
  /** Latest released version for this platform */
  currentVersion!: string;

  /** Lowest version still allowed to connect — older clients must update */
  minimumVersion!: string;

  /** Store / download URL for the update */
  updateUrl!: string;

  /**
   * Convenience flag — true when the client's supplied `currentVersion` is
   * below `minimumVersion`.  Computed server-side so the client doesn't need
   * to re-implement semver comparison.
   */
  isForceUpdate!: boolean;
}

// ---------------------------------------------------------------------------
// Controller
// ---------------------------------------------------------------------------

/**
 * App version check endpoint consumed by the Flutter native app on launch.
 *
 * Returns the current published version and the minimum allowed version.
 * Version values are read from environment variables so they can be changed
 * via a deploy / config update without a code change.
 *
 * Version format: MAJOR.MINOR.PATCH (no build metadata)
 *
 * Environment variables (per platform):
 *   APP_VERSION_ANDROID_CURRENT   (default: "1.0.0")
 *   APP_VERSION_ANDROID_MINIMUM   (default: "1.0.0")
 *   APP_VERSION_IOS_CURRENT       (default: "1.0.0")
 *   APP_VERSION_IOS_MINIMUM       (default: "1.0.0")
 *   APP_VERSION_WINDOWS_CURRENT   (default: "1.0.0")
 *   APP_VERSION_WINDOWS_MINIMUM   (default: "1.0.0")
 *   APP_STORE_URL_ANDROID         (default: Google Play URL)
 *   APP_STORE_URL_IOS             (default: App Store URL)
 *   APP_STORE_URL_WINDOWS         (default: Microsoft Store URL)
 */
@ApiTags('App')
@Controller('app')
export class AppVersionController {
  constructor(private readonly config: ConfigService) {}

  @ApiOperation({ summary: 'Check app version for forced update' })
  @ApiResponse({ status: 200, description: 'Check app version for forced update' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('version-check')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Check app version',
    description:
      'Called by the Flutter native app on launch to determine if an update ' +
      'is available or required.  Does NOT require authentication — this must ' +
      'be callable before the user logs in.',
  })
  @ApiQuery({
    name: 'platform',
    required: true,
    enum: ['android', 'ios', 'windows', 'macos', 'unknown'],
    description: 'Target platform of the calling app',
  })
  @ApiQuery({
    name: 'currentVersion',
    required: true,
    example: '1.2.3',
    description: 'Semantic version string of the installed app',
  })
  @ApiResponse({
    status: 200,
    description: 'Version info for the requesting platform',
    type: VersionCheckResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid platform or version string supplied',
  })
  versionCheck(
    @Query('platform') platform: string,
    @Query('currentVersion') currentVersion: string,
  ): VersionCheckResponseDto {
    const p = this._normalizePlatform(platform);
    const { currentVersion: serverCurrent, minimumVersion: serverMinimum, updateUrl } =
      this._getVersionConfig(p);

    const isForceUpdate = this._compareSemver(currentVersion ?? '0.0.0', serverMinimum) < 0;

    return {
      currentVersion: serverCurrent,
      minimumVersion: serverMinimum,
      updateUrl,
      isForceUpdate,
    };
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  private _normalizePlatform(raw: string): AppPlatform {
    const allowed: AppPlatform[] = ['android', 'ios', 'windows', 'macos'];
    const lower = (raw ?? '').toLowerCase() as AppPlatform;
    return allowed.includes(lower) ? lower : 'unknown';
  }

  private _getVersionConfig(platform: AppPlatform): {
    currentVersion: string;
    minimumVersion: string;
    updateUrl: string;
  } {
    const prefix = `APP_VERSION_${platform.toUpperCase()}`;

    const currentVersion =
      this.config.get<string>(`${prefix}_CURRENT`) ?? '1.0.0';
    const minimumVersion =
      this.config.get<string>(`${prefix}_MINIMUM`) ?? '1.0.0';

    const storeUrlKey = `APP_STORE_URL_${platform.toUpperCase()}`;
    const updateUrl =
      this.config.get<string>(storeUrlKey) ??
      this._defaultStoreUrl(platform);

    return { currentVersion, minimumVersion, updateUrl };
  }

  private _defaultStoreUrl(platform: AppPlatform): string {
    switch (platform) {
      case 'android':
        return 'https://play.google.com/store/apps/details?id=school.brightpath';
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
  private _compareSemver(a: string, b: string): number {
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
}
