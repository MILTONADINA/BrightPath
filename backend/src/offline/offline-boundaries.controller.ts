import { Controller, Get, Header, Param, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { OfflineBoundariesHelper } from './offline-boundaries.helper';
import {
  OfflineBoundariesManifestDto,
  OfflineBoundariesSurfaceParamDto,
} from './dto/offline-boundaries.dto';

/**
 * Boundary manifest read (feature 27, API Requirements): lists the offline
 * journeys the compiled release profile admits for one surface. It carries no
 * tenant or school data, so any authenticated principal may read it; it is
 * empty on every surface in FIRST_SCHOOL_PORTAL_V1.
 */
@ApiTags('Offline')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@Controller('offline/boundaries')
@UseGuards(SupabaseGuard, RolesGuard)
export class OfflineBoundariesController {
  constructor(private readonly boundaries: OfflineBoundariesHelper) {}

  @Get(':surface')
  @SkipRoles()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Offline boundary manifest for one surface' })
  @ApiOkResponse({ type: OfflineBoundariesManifestDto })
  manifest(
    @Param() params: OfflineBoundariesSurfaceParamDto,
  ): Promise<OfflineBoundariesManifestDto> {
    return this.boundaries.manifest(params.surface, new Date());
  }
}
