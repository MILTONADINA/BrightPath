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

/**
 * Offline preload bundle for the portal/PWA sync service. Staff-only: the
 * bundle carries the caller's authorized school rosters and recent attendance,
 * so it is restricted to staff surfaces (parents/students never preload it).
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
    summary: 'Organization-scoped offline data bundle to seed IndexedDB',
  })
  preload(@Req() req: AuthenticatedRequest): Promise<OfflinePreloadBundle> {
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
