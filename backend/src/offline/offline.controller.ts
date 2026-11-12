import { requireActorId } from '../common/require-actor-id';
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Request,
  UseGuards,
  BadRequestException,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { OfflineRecoveryOperationGate } from './offline-recovery.helper';
import {
  OfflineRecoveryExportThrottle,
  OfflineRecoveryReadThrottle,
} from './offline-recovery-throttle.helper';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { OfflinePacksService, OfflinePackView } from './offline-packs.service';
import { CreateOfflinePackDto } from './dto/create-offline-pack.dto';
import { RecordDownloadDto } from './dto/record-download.dto';
import { PwaInstallDto } from './dto/pwa-install.dto';
import {
  assertOfflinePacksAdmitted,
  assertPwaInstallAdmitted,
} from './offline-boundaries.helper';

const DISABLED_404 = {
  status: 404,
  description: 'RELEASE.OPERATION.DISABLED: no admitted offline journey',
} as const;

interface AuthedRequest extends Request {
  user?: { sub: string; tenant_id?: string | null };
}

/**
 * Offline content packs + PWA install logging for the web portal / PWA.
 * Shares the `lms` route prefix with LmsController (NestJS merges them); the
 * paths here are fully-specified so there is no `:param` shadowing risk.
 * Authenticated; tenant is always derived from the JWT, never the body.
 *
 * SECURITY: @SkipRoles() is applied PER-HANDLER (never on the class) only to the
 * routes every authenticated user must reach to consume packs — list, download,
 * install. The authoring write (create/publish) carries an explicit @Roles()
 * staff gate. NOTE: a class-level @SkipRoles() would short-circuit RolesGuard
 * (getAllAndOverride([handler, class]) returns the class value first) and silently
 * defeat any method-level @Roles(), so the skip MUST stay off the class.
 */
@ApiTags('LMS Offline')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class OfflineController {
  constructor(private readonly packs: OfflinePacksService) {}

  private tenant(req: AuthedRequest): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    return tenantId;
  }

  @Get('offline/packs')
  @OfflineRecoveryOperationGate('offline.pack.list')
  @OfflineRecoveryReadThrottle()
  @SkipRoles()
  @ApiOperation({ summary: 'List offline content packs for the tenant' })
  @ApiResponse({ status: 200, description: 'Packs returned' })
  @ApiResponse(DISABLED_404)
  list(
    @Request() req: AuthedRequest,
    @Query('classId') classId?: string,
  ): Promise<OfflinePackView[]> {
    const tenantId = this.tenant(req);
    // Feature 27 FR-010: admission after the JWT-derived scope, before any read.
    assertOfflinePacksAdmitted('offline.packs.list');
    return this.packs.list(tenantId, classId, req.user?.sub);
  }

  @Post('offline/packs')
  @OfflineRecoveryOperationGate('offline.pack.create')
  @OfflineRecoveryExportThrottle()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Create an offline content pack (staff only)' })
  @ApiResponse({ status: 201, description: 'Pack created' })
  @ApiResponse(DISABLED_404)
  create(
    @Request() req: AuthedRequest,
    @Body() dto: CreateOfflinePackDto,
  ): Promise<OfflinePackView> {
    const tenantId = this.tenant(req);
    assertOfflinePacksAdmitted('offline.packs.create');
    return this.packs.create(tenantId, dto, requireActorId(req.user?.sub));
  }

  @Post('offline/packs/:id/download')
  @OfflineRecoveryOperationGate('offline.pack.download')
  @OfflineRecoveryReadThrottle()
  @SkipRoles()
  @ApiOperation({ summary: 'Record an offline pack download' })
  @ApiResponse({ status: 201, description: 'Download recorded' })
  @ApiResponse(DISABLED_404)
  async download(
    @Request() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordDownloadDto,
  ): Promise<{ success: true }> {
    const tenantId = this.tenant(req);
    const actorId = requireActorId(req.user?.sub);
    assertOfflinePacksAdmitted('offline.packs.download');
    await this.packs.recordDownload(tenantId, actorId, id, dto.device_info);
    return { success: true };
  }

  @Post('pwa/install')
  @SkipRoles()
  @ApiOperation({ summary: 'Log a PWA installation' })
  @ApiResponse({ status: 201, description: 'Installation logged' })
  @ApiResponse({
    status: 404,
    description: 'RELEASE.OPERATION.DISABLED while PWA mode is off',
  })
  async install(
    @Request() req: AuthedRequest,
    @Body() dto: PwaInstallDto,
  ): Promise<{ success: true }> {
    const tenantId = this.tenant(req);
    const actorId = requireActorId(req.user?.sub);
    // Feature 27 FR-011: typed unavailable, before any write, while PWA mode is off.
    assertPwaInstallAdmitted();
    await this.packs.logInstall(tenantId, actorId, dto.device_info);
    return { success: true };
  }
}
