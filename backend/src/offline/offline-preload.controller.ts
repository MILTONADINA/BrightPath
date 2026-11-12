import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import {
  OfflinePreloadService,
  OfflinePreloadBundle,
} from './offline-preload.service';
import { OfflinePreloadDatasetService } from './offline-preload-dataset.service';
import { PreloadDatasetParamsDto } from './dto/preload-dataset-params.dto';
import type { PreloadDatasetPolicy } from './offline-preload.types';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { assertOfflinePreloadBundleListed } from './offline-preload-profile-gate.helper';

/**
 * Legacy offline preload bundle and dataset policy. Staff-only. The bundle is
 * not listed by the offline release profile (FR-029) and is capped rather than
 * paginated (FR-028), so GET /offline/preload is refused with
 * SYNC.DATASET.NOT_LISTED before any read; the named, paginated replacement is
 * GET /sync/datasets/:datasetId/preload. The policy route carries no tenant
 * data and stays available.
 */
@ApiTags('Offline')
@ApiBearerAuth('supabase-jwt')
@Controller('offline')
@UseGuards(SupabaseGuard, RolesGuard)
export class OfflinePreloadController {
  constructor(
    private readonly service: OfflinePreloadService,
    private readonly datasets: OfflinePreloadDatasetService,
  ) {}

  @Get('preload')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_PRINCIPAL,
    UserRole.DIRECTOR_OF_STUDIES,
    UserRole.REGISTRAR,
    UserRole.HOD,
    UserRole.CLASS_TEACHER,
    UserRole.TEACHER,
  )
  @ApiOperation({
    summary:
      'Legacy offline bundle; refused while the release profile does not list it (FR-029)',
    deprecated: true,
  })
  @ApiResponse({
    status: 403,
    description:
      'SYNC.DATASET.NOT_LISTED: the release profile does not list this bundle; use GET /sync/datasets/{datasetId}/preload',
  })
  preload(@Req() req: AuthenticatedRequest): Promise<OfflinePreloadBundle> {
    assertOfflinePreloadBundleListed();
    return this.service.preload(req.user.sub);
  }

  @Get('preload/datasets/:datasetId')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_PRINCIPAL,
    UserRole.DIRECTOR_OF_STUDIES,
    UserRole.REGISTRAR,
    UserRole.HOD,
    UserRole.CLASS_TEACHER,
    UserRole.TEACHER,
  )
  @ApiOperation({
    summary:
      'Dataset identity, schema version and expiry policy (no tenant data)',
  })
  @ApiResponse({ status: 200, description: 'Dataset policy (FR-001)' })
  @ApiResponse({
    status: 404,
    description: 'Dataset id outside the closed list',
  })
  describeDataset(
    @Param() params: PreloadDatasetParamsDto,
  ): PreloadDatasetPolicy {
    return this.datasets.describe(params.datasetId);
  }
}
