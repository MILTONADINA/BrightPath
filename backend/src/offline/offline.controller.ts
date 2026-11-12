import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import {
  DISABLED,
  IDEMPOTENCY_HEADER,
  OfflineControllerDocs,
  OfflinePackRoute,
  TOO_MANY,
} from './offline-pack-route.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { lmsOfflineActor } from '../lms/lms-offline-actor';
import { LmsOfflineIdempotencyGuard } from '../lms/lms-offline-idempotency.guard';
import { LmsOfflineProfileGuard } from '../lms/lms-offline-profile.guard';
import {
  LmsOfflineRateLimit,
  LmsOfflineRateLimitGuard,
} from '../lms/lms-offline-rate-limit.guard';
import { CreateOfflinePackDto } from './dto/create-offline-pack.dto';
import { PwaInstallDto } from './dto/pwa-install.dto';
import {
  LmsOfflineLegacyOperationId,
  LmsOfflinePackDownloadDto,
  LmsOfflinePackDownloadResultDto,
  LmsOfflinePackDto,
  LmsOfflinePackListQueryDto,
  OfflineLmsPackGate,
  operationDisabled,
} from './offline-lms-gate.helper';
import { OfflinePacksService, OfflinePackView } from './offline-packs.service';
import { assertOfflinePacksAdmitted } from './offline-boundaries.helper';

/**
 * Legacy offline packs + PWA install: feature-69 LMS offline authorization
 * (LmsOfflineProfileGuard, per-school grant) plus feature-28 profile-stamp
 * admission. Tenant/actor come only from the JWT. @SkipRoles stays
 * per-handler, never on the class, so create's @Roles gate holds.
 */
@OfflineControllerDocs()
@Controller('lms')
@UseGuards(SupabaseGuard, LmsOfflineProfileGuard, RolesGuard)
export class OfflineController {
  constructor(
    private readonly packs: OfflinePacksService,
    private readonly gate: OfflineLmsPackGate,
  ) {}

  @Get('offline/packs')
  @OfflinePackRoute('offline.pack.list', 'read', 'lms.offline.pack.list')
  @SkipRoles()
  @ApiOperation({ summary: "List one school's offline packs (max 100)" })
  @ApiOkResponse({ type: LmsOfflinePackDto, isArray: true })
  @ApiNotFoundResponse({ description: DISABLED })
  async list(
    @Req() req: RoleScopedRequest,
    @Query() query: LmsOfflinePackListQueryDto,
  ): Promise<OfflinePackView[]> {
    const actor = lmsOfflineActor(req);
    assertOfflinePacksAdmitted('offline.packs.list'); // feature 27 FR-010
    const org = await this.gate.assertSchoolGrant(
      actor,
      query.organization_id,
      'lms.offline.pack.list',
    );
    return this.packs.list(actor.tenantId, org, query, actor.actorId);
  }

  @Post('offline/packs')
  @OfflinePackRoute('offline.pack.create', 'export', 'lms.offline.pack.create')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @UseGuards(LmsOfflineIdempotencyGuard)
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Create an offline content pack for one school' })
  @ApiCreatedResponse({ type: LmsOfflinePackDto })
  @ApiNotFoundResponse({ description: DISABLED })
  async create(
    @Req() req: RoleScopedRequest,
    @Body() dto: CreateOfflinePackDto,
  ): Promise<OfflinePackView> {
    const actor = lmsOfflineActor(req);
    assertOfflinePacksAdmitted('offline.packs.create'); // feature 27 FR-010
    const org = await this.gate.assertSchoolGrant(
      actor,
      dto.school_id,
      'lms.offline.pack.create',
    );
    return this.packs.create(actor.tenantId, org, dto, actor.actorId);
  }

  @Post('offline/packs/:id/download')
  @OfflinePackRoute(
    'offline.pack.download',
    'read',
    'lms.offline.pack.download',
  )
  @SkipRoles()
  @LmsOfflineRateLimit('preload')
  @UseGuards(LmsOfflineIdempotencyGuard, LmsOfflineRateLimitGuard)
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Download a pack under a live LMS offline lease' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: LmsOfflinePackDownloadResultDto })
  @ApiNotFoundResponse({ description: DISABLED })
  @ApiTooManyRequestsResponse({ description: TOO_MANY })
  async download(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsOfflinePackDownloadDto,
  ): Promise<LmsOfflinePackDownloadResultDto> {
    const actor = lmsOfflineActor(req);
    assertOfflinePacksAdmitted('offline.packs.download'); // feature 27 FR-010
    const stamp = await this.packs.assertDownloadAdmitted(
      actor.tenantId,
      actor.actorId,
      id,
    );
    return this.gate.download(actor, id, dto, stamp);
  }

  @Post('pwa/install')
  @SkipRoles()
  @LmsOfflineLegacyOperationId('lms.pwa.install')
  @ApiOperation({ summary: 'PWA install logging (disabled in release 1)' })
  @ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED: PWA install logging is off in release 1' })
  install(@Body() _dto: PwaInstallDto): never {
    // Disabled in release 1: no install record is ever written.
    throw operationDisabled();
  }
}
