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
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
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

const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: true,
  description: 'Required on every effectful LMS offline route',
};
const DISABLED = 'Operation disabled, or resource not found in scope';

/**
 * Legacy offline packs + PWA install, migrated onto the feature-69 LMS offline
 * authorization model (API Requirements). LmsOfflineProfileGuard denies every
 * route whose operation id the active profile does not admit, before any
 * domain read; FIRST_SCHOOL_PORTAL_V1 admits none (LB-18 online-only). Tenant
 * and actor come only from the verified JWT; the school is an explicit,
 * capability-checked ADR-006 leaf. @SkipRoles stays per-handler, never on the
 * class, so the create route's @Roles staff gate is not short-circuited.
 */
@ApiTags('LMS Offline')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('lms')
@UseGuards(SupabaseGuard, LmsOfflineProfileGuard, RolesGuard)
export class OfflineController {
  constructor(
    private readonly packs: OfflinePacksService,
    private readonly gate: OfflineLmsPackGate,
  ) {}

  @Get('offline/packs')
  @SkipRoles()
  @LmsOfflineLegacyOperationId('lms.offline.pack.list')
  @ApiOperation({ summary: "List one school's offline packs (max 100)" })
  @ApiOkResponse({ type: LmsOfflinePackDto, isArray: true })
  @ApiNotFoundResponse({ description: DISABLED })
  async list(
    @Req() req: RoleScopedRequest,
    @Query() query: LmsOfflinePackListQueryDto,
  ): Promise<OfflinePackView[]> {
    const actor = lmsOfflineActor(req);
    const org = await this.gate.assertSchoolGrant(
      actor,
      query.organization_id,
      'lms.offline.pack.list',
    );
    return this.packs.list(actor.tenantId, org, query);
  }

  @Post('offline/packs')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @LmsOfflineLegacyOperationId('lms.offline.pack.create')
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
    const org = await this.gate.assertSchoolGrant(
      actor,
      dto.school_id,
      'lms.offline.pack.create',
    );
    return this.packs.create(actor.tenantId, org, dto);
  }

  @Post('offline/packs/:id/download')
  @SkipRoles()
  @LmsOfflineLegacyOperationId('lms.offline.pack.download')
  @LmsOfflineRateLimit('preload')
  @UseGuards(LmsOfflineIdempotencyGuard, LmsOfflineRateLimitGuard)
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({ summary: 'Download a pack under a live LMS offline lease' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: LmsOfflinePackDownloadResultDto })
  @ApiNotFoundResponse({ description: DISABLED })
  @ApiTooManyRequestsResponse({
    description: 'Per-principal or per-device limit reached',
  })
  download(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsOfflinePackDownloadDto,
  ): Promise<LmsOfflinePackDownloadResultDto> {
    return this.gate.download(lmsOfflineActor(req), id, dto);
  }

  @Post('pwa/install')
  @SkipRoles()
  @LmsOfflineLegacyOperationId('lms.pwa.install')
  @ApiOperation({ summary: 'PWA install logging (disabled in release 1)' })
  @ApiNotFoundResponse({ description: 'Operation disabled' })
  install(@Body() _dto: PwaInstallDto): never {
    // Disabled in release 1 and unspecified for later profiles: even if a
    // profile admitted the id, no install record is written (deny by default).
    throw operationDisabled();
  }
}
