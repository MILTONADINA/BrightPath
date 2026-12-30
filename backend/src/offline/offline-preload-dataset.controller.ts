import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { OfflinePreloadDatasetService } from './offline-preload-dataset.service';
import { PreloadDatasetParamsDto } from './dto/preload-dataset-params.dto';
import { PreloadDatasetPolicyView } from './dto/offline-preload-dataset-response.dto';
import type { PreloadDatasetPolicy } from './offline-preload.types';

/**
 * Feature 57 FR-001: the dataset identity, schema version and expiry policy of
 * one named preload dataset. Carries no tenant data. Split from the legacy
 * OfflinePreloadController because GET /offline/preload is owned by the
 * feature-69 LmsOfflineManifestController and the legacy staff bundle handler
 * is not registered; the named, paginated replacement for the bundle is
 * GET /sync/datasets/:datasetId/preload.
 */
@ApiTags('Offline')
@ApiBearerAuth('supabase-jwt')
@Controller('offline')
@UseGuards(SupabaseGuard, RolesGuard)
export class OfflinePreloadDatasetController {
  constructor(private readonly datasets: OfflinePreloadDatasetService) {}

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
  @ApiResponse({
    status: 200,
    type: PreloadDatasetPolicyView,
    description: 'Dataset policy (FR-001)',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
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
