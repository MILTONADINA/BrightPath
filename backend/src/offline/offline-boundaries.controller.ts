import {
  Controller,
  Get,
  Header,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import { ProjectedResponse } from '../common/validation/response-projection';
import { Roles } from '../auth/roles.decorator';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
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

  /** FR-012: takes no value, so none can stand in for counsel's decision. */
  @Post()
  @Roles(...SYNC_WRITE_ROLES)
  @ProjectedResponse(OfflineBoundariesManifestDto, { created: true })
  @ApiOperation({ summary: 'Publish a surface boundary (not available)' })
  @ApiNotFoundResponse({
    description: 'RELEASE.OPERATION.DISABLED (COUNSEL_POLICY_REQUIRED).',
  })
  publish(): never {
    return this.boundaries.publish();
  }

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
