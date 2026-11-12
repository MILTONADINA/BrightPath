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
  list(
    @Request() req: AuthedRequest,
    @Query('classId') classId?: string,
  ): Promise<OfflinePackView[]> {
    return this.packs.list(this.tenant(req), classId, req.user?.sub);
  }

  @Post('offline/packs')
  @OfflineRecoveryOperationGate('offline.pack.create')
  @OfflineRecoveryExportThrottle()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Create an offline content pack (staff only)' })
  @ApiResponse({ status: 201, description: 'Pack created' })
  create(
    @Request() req: AuthedRequest,
    @Body() dto: CreateOfflinePackDto,
  ): Promise<OfflinePackView> {
    return this.packs.create(
      this.tenant(req),
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Post('offline/packs/:id/download')
  @OfflineRecoveryOperationGate('offline.pack.download')
  @OfflineRecoveryReadThrottle()
  @SkipRoles()
  @ApiOperation({ summary: 'Record an offline pack download' })
  @ApiResponse({ status: 201, description: 'Download recorded' })
  async download(
    @Request() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordDownloadDto,
  ): Promise<{ success: true }> {
    await this.packs.recordDownload(
      this.tenant(req),
      requireActorId(req.user?.sub),
      id,
      dto.device_info,
    );
    return { success: true };
  }

  @Post('pwa/install')
  @SkipRoles()
  @ApiOperation({ summary: 'Log a PWA installation' })
  @ApiResponse({ status: 201, description: 'Installation logged' })
  async install(
    @Request() req: AuthedRequest,
    @Body() dto: PwaInstallDto,
  ): Promise<{ success: true }> {
    await this.packs.logInstall(
      this.tenant(req),
      requireActorId(req.user?.sub),
      dto.device_info,
    );
    return { success: true };
  }
}
