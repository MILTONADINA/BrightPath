import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { lmsOfflineActor } from './lms-offline-actor';
import { LmsOfflineIdempotencyGuard } from './lms-offline-idempotency.guard';
import { LmsOfflineLeaseService } from './lms-offline-lease.service';
import { LmsOfflinePreloadService } from './lms-offline-preload.service';
import {
  LmsOfflineOperationId,
  LmsOfflineProfileGuard,
} from './lms-offline-profile.guard';
import {
  LmsOfflineRateLimit,
  LmsOfflineRateLimitGuard,
} from './lms-offline-rate-limit.guard';
import {
  LmsOfflineLeaseDto,
  LmsOfflineLeaseRenewDto,
  LmsOfflineLeaseRevokeDto,
  LmsOfflineManifestDto,
  LmsOfflinePreloadAuthorizeDto,
} from './dto/lms-offline-experience.dto';

const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: true,
  description: 'Required on every effectful LMS offline route',
};

/**
 * Preload authorization and leases (FR-001, FR-011, FR-012). Every route is
 * denied by the profile guard (404 RELEASE.OPERATION.DISABLED) until a signed
 * profile admits it; FIRST_SCHOOL_PORTAL_V1 admits none (LB-18 online-only).
 */
@ApiTags('LMS Offline')
@ApiBearerAuth('supabase-jwt')
@Controller('offline')
@UseGuards(SupabaseGuard, LmsOfflineProfileGuard, RolesGuard)
export class LmsOfflineExperienceController {
  constructor(
    private readonly preload: LmsOfflinePreloadService,
    private readonly leases: LmsOfflineLeaseService,
  ) {}

  @Post('preload/authorize')
  @HttpCode(200)
  @SkipRoles()
  @LmsOfflineOperationId('lms.offline.preload.authorize')
  @LmsOfflineRateLimit('preload')
  @UseGuards(LmsOfflineIdempotencyGuard, LmsOfflineRateLimitGuard)
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary: 'Authorize a bounded preload projection (no content bytes)',
  })
  @ApiOkResponse({ type: LmsOfflineManifestDto })
  @ApiUnprocessableEntityResponse({
    description: 'A declared preload input is missing or out of policy',
  })
  @ApiNotFoundResponse({
    description: 'Operation disabled, or resource not found in scope',
  })
  @ApiTooManyRequestsResponse({
    description: 'Per-principal or per-device limit reached',
  })
  authorize(
    @Body() dto: LmsOfflinePreloadAuthorizeDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsOfflineManifestDto> {
    return this.preload.authorize(lmsOfflineActor(req), dto);
  }

  @Post('leases/:leaseId/renew')
  @HttpCode(200)
  @SkipRoles()
  @LmsOfflineOperationId('lms.offline.lease.renew')
  @LmsOfflineRateLimit('renew')
  @UseGuards(LmsOfflineIdempotencyGuard, LmsOfflineRateLimitGuard)
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary: 'Renew a lease within policy; denied after revocation or expiry',
  })
  @ApiParam({ name: 'leaseId', format: 'uuid' })
  @ApiOkResponse({ type: LmsOfflineLeaseDto })
  @ApiNotFoundResponse({
    description: 'Operation disabled, or lease not found',
  })
  @ApiTooManyRequestsResponse({
    description: 'Per-principal or per-device limit reached',
  })
  renew(
    @Param('leaseId', ParseUUIDPipe) leaseId: string,
    @Body() dto: LmsOfflineLeaseRenewDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsOfflineLeaseDto> {
    return this.leases.renew(lmsOfflineActor(req), leaseId, dto);
  }

  @Post('leases/:leaseId/revoke')
  @HttpCode(200)
  @SkipRoles()
  @LmsOfflineOperationId('lms.offline.lease.revoke')
  @UseGuards(LmsOfflineIdempotencyGuard)
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Revoke a lease/partition; locks at next contact' })
  @ApiParam({ name: 'leaseId', format: 'uuid' })
  @ApiOkResponse({ type: LmsOfflineLeaseDto })
  @ApiNotFoundResponse({
    description: 'Operation disabled, or lease not found',
  })
  revoke(
    @Param('leaseId', ParseUUIDPipe) leaseId: string,
    @Body() dto: LmsOfflineLeaseRevokeDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsOfflineLeaseDto> {
    return this.leases.revoke(lmsOfflineActor(req), leaseId, dto);
  }
}
