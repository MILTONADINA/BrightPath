import { Controller, Get, Query, HttpCode, HttpStatus } from '@nestjs/common';
import {
  ApiOperation,
  ApiProperty,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { Public } from '../auth/public.decorator';
import {
  normalizePlatform,
  getVersionConfig,
  compareSemver,
} from './app-version.helpers';
import { VersionCheckQueryDto } from './app-version-check-query.dto';

// ---------------------------------------------------------------------------
// Response DTO (also used as Swagger schema)
// ---------------------------------------------------------------------------

export class VersionCheckResponseDto {
  /** Latest released version for this platform */
  @ApiProperty({ example: '1.4.0' })
  currentVersion!: string;

  /** Lowest version still allowed to connect — older clients must update */
  @ApiProperty({ example: '1.2.0' })
  minimumVersion!: string;

  /** Store / download URL for the update */
  @ApiProperty({ format: 'uri' })
  updateUrl!: string;

  /**
   * Convenience flag — true when the client's supplied `currentVersion` is
   * below `minimumVersion`.  Computed server-side so the client doesn't need
   * to re-implement semver comparison.
   */
  @ApiProperty({ type: Boolean })
  isForceUpdate!: boolean;
}

/** `error` member of the standard failure envelope (HttpExceptionFilter). */
export class VersionCheckErrorDetailDto {
  @ApiProperty({ example: 'VALIDATION.FAILED' })
  code!: string;

  @ApiProperty({ example: 'Validation failed' })
  message!: string;
}

/** Failure envelope returned with HTTP 400 for GET /app/version-check. */
export class VersionCheckErrorResponseDto {
  @ApiProperty({ example: false })
  success!: boolean;

  @ApiProperty({ nullable: true, type: Object, example: null })
  data!: null;

  @ApiProperty({ type: VersionCheckErrorDetailDto })
  error!: VersionCheckErrorDetailDto;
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
// The Flutter app calls /app/version-check on launch — BEFORE any subscription
// exists and for any tenant. @Public() makes the global SubscriptionGuard
// short-circuit; without it a lapsed/no-subscription tenant got a 402 and the
// force-update switch was silently unreachable.
@Public()
export class AppVersionController {
  constructor(private readonly config: ConfigService) {}

  @Get('version-check')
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
  versionCheck(@Query() query: VersionCheckQueryDto): VersionCheckResponseDto {
    const p = normalizePlatform(query.platform);
    const {
      currentVersion: serverCurrent,
      minimumVersion: serverMinimum,
      updateUrl,
    } = getVersionConfig(this.config, p);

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
