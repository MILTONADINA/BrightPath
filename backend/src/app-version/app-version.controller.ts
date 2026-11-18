import { Controller, Get, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { Public } from '../auth/public.decorator';
import { getVersionConfig, compareSemver } from './app-version.helpers';
import { VersionCheckQueryDto } from './app-version-check-query.dto';
import {
  VersionCheckErrorResponseDto,
  VersionCheckResponseDto,
} from './app-version-response.dto';
import { ProjectResponseOnto } from '../common/validation/response-projection';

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
 * Version format: MAJOR.MINOR.PATCH (no build metadata). Query input is
 * validated by VersionCheckQueryDto: `currentVersion` and `platform` are both
 * required, and missing, malformed or unknown query input returns 400.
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
 *   APP_VERSION_MACOS_CURRENT / _MINIMUM, APP_VERSION_UNKNOWN_CURRENT / _MINIMUM
 *                                 (default: "1.0.0")
 *   APP_STORE_URL_WINDOWS         (default: Microsoft Store URL)
 *   APP_STORE_URL_MACOS / APP_STORE_URL_UNKNOWN (default: download page URL)
 *
 * The "1.0.0" defaults apply to Android and iOS only outside production; in
 * production their CURRENT and MINIMUM variables are required.
 */
@ApiTags('App')
@Controller('app')
// The Flutter app calls /app/version-check on launch — BEFORE any subscription
// exists and for any tenant. @Public() makes the global SubscriptionGuard
// short-circuit; without it a lapsed/no-subscription tenant got a 402 and the
// force-update switch was silently unreachable.
@Public()
export class AppVersionController {
  constructor(private readonly config: ConfigService) {}

  @Get('version-check')
  @ProjectResponseOnto(VersionCheckResponseDto)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Check app version',
    description:
      'Called by the Flutter native app on launch to determine if an update ' +
      'is available or required.  Does NOT require authentication — this must ' +
      'be callable before the user logs in.',
  })
  @ApiResponse({
    status: 200,
    description: 'Version info for the requesting platform',
    type: VersionCheckResponseDto,
  })
  @ApiResponse({
    status: 400,
    description:
      'Missing or malformed currentVersion, platform outside the supported ' +
      'enum, or an unknown query parameter',
    type: VersionCheckErrorResponseDto,
  })
  @ApiResponse({
    status: 500,
    description:
      'Server misconfiguration: a malformed or inconsistent APP_VERSION_* / ' +
      'APP_STORE_URL_* setting (e.g. MINIMUM above CURRENT). Not caused by ' +
      'the request; fix the deployment configuration.',
    type: VersionCheckErrorResponseDto,
  })
  @ApiResponse({
    status: 429,
    description: 'Rate limit exceeded (global throttler)',
    type: VersionCheckErrorResponseDto,
  })
  @ApiResponse({
    status: 503,
    description:
      'Service unavailable (e.g. the platform is temporarily unreachable). ' +
      'This route reads only configuration, never the database.',
    type: VersionCheckErrorResponseDto,
  })
  versionCheck(@Query() query: VersionCheckQueryDto): VersionCheckResponseDto {
    const {
      currentVersion: serverCurrent,
      minimumVersion: serverMinimum,
      updateUrl,
    } = getVersionConfig(this.config, query.platform);

    const isForceUpdate =
      compareSemver(query.currentVersion, serverMinimum) < 0;

    return {
      currentVersion: serverCurrent,
      minimumVersion: serverMinimum,
      updateUrl,
      isForceUpdate,
    };
  }
}
