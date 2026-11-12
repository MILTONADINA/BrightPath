import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { OfflineRecoveryOperationGate } from '../offline/offline-recovery.helper';
import { OfflineRecoveryReadThrottle } from '../offline/offline-recovery-throttle.helper';
import { lmsOfflineActor } from './lms-offline-actor';
import { LmsOfflineManifestService } from './lms-offline-manifest.service';
import {
  LmsOfflineOperationId,
  LmsOfflineProfileGuard,
} from './lms-offline-profile.guard';
import {
  LmsOfflineRateLimit,
  LmsOfflineRateLimitGuard,
} from './lms-offline-rate-limit.guard';
import {
  LmsOfflineManifestPageDto,
  LmsOfflineManifestQueryDto,
} from './dto/lms-offline-manifest.dto';

/**
 * GET /offline/preload migrated onto the preload authorization (FR-001,
 * US-69.1, FR-012). Denied by the profile guard (404
 * RELEASE.OPERATION.DISABLED) before any domain read until a signed profile
 * admits the operation; FIRST_SCHOOL_PORTAL_V1 admits none (LB-18). The
 * closed vocabulary has no separate manifest-read id yet, so the route
 * declares the preload-authorization operation it belongs to.
 */
@ApiTags('LMS Offline')
@ApiBearerAuth('supabase-jwt')
@Controller('offline')
@UseGuards(SupabaseGuard, LmsOfflineProfileGuard, RolesGuard)
export class LmsOfflineManifestController {
  constructor(private readonly manifest: LmsOfflineManifestService) {}

  @Get('preload')
  @OfflineRecoveryOperationGate('offline.preload')
  @OfflineRecoveryReadThrottle()
  @SkipRoles()
  @LmsOfflineOperationId('lms.offline.preload.authorize')
  @LmsOfflineRateLimit('preload')
  @UseGuards(LmsOfflineRateLimitGuard)
  @ApiOperation({
    summary:
      "The caller's authorized preload manifest on one device (no content bytes)",
  })
  @ApiOkResponse({ type: LmsOfflineManifestPageDto })
  @ApiBadRequestResponse({ description: 'Query failed validation' })
  @ApiNotFoundResponse({
    description: 'Operation disabled, or no grant in this school',
  })
  @ApiTooManyRequestsResponse({
    description: 'Per-principal or per-device limit reached',
  })
  list(
    @Query() query: LmsOfflineManifestQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsOfflineManifestPageDto> {
    return this.manifest.list(lmsOfflineActor(req), query);
  }
}
