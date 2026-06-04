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
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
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
 */
@ApiTags('LMS Offline')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class OfflineController {
  constructor(private readonly packs: OfflinePacksService) {}

  private tenant(req: AuthedRequest): string {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant context required');
    return tenantId;
  }

  @Get('offline/packs')
  @ApiOperation({ summary: 'List offline content packs for the tenant' })
  @ApiResponse({ status: 200, description: 'Packs returned' })
  list(
    @Request() req: AuthedRequest,
    @Query('classId') classId?: string,
  ): Promise<OfflinePackView[]> {
    return this.packs.list(this.tenant(req), classId);
  }

  @Post('offline/packs')
  @ApiOperation({ summary: 'Create an offline content pack' })
  @ApiResponse({ status: 201, description: 'Pack created' })
  create(
    @Request() req: AuthedRequest,
    @Body() dto: CreateOfflinePackDto,
  ): Promise<OfflinePackView> {
    return this.packs.create(this.tenant(req), dto);
  }

  @Post('offline/packs/:id/download')
  @ApiOperation({ summary: 'Record an offline pack download' })
  @ApiResponse({ status: 201, description: 'Download recorded' })
  async download(
    @Request() req: AuthedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordDownloadDto,
  ): Promise<{ success: true }> {
    await this.packs.recordDownload(
      this.tenant(req),
      req.user!.sub,
      id,
      dto.device_info,
    );
    return { success: true };
  }

  @Post('pwa/install')
  @ApiOperation({ summary: 'Log a PWA installation' })
  @ApiResponse({ status: 201, description: 'Installation logged' })
  async install(
    @Request() req: AuthedRequest,
    @Body() dto: PwaInstallDto,
  ): Promise<{ success: true }> {
    await this.packs.logInstall(
      this.tenant(req),
      req.user!.sub,
      dto.device_info,
    );
    return { success: true };
  }
}
