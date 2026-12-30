import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { SaasLifecyclePageQueryDto } from '../lifecycle/dto/saas-lifecycle.dto';
import { CatalogueOperation } from './release-operation.decorator';
import { ReleaseOperationGuard } from './release-operation.guard';
import { listReleaseOperations } from './release-operations-view.helper';
import { ReleaseOperationsPageDto } from './dto/release-operations-response.dto';

/**
 * Feature 93 read-only release operations viewer (FR-002, US-93.1): each
 * catalogued atomic operation with its enabled/disabled state in the active
 * profile. No family-level entries; no write here. Itself a catalogued
 * operation, disabled until admitted.
 */
@ApiTags('Platform Release')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/release')
@UseGuards(SupabaseGuard, RolesGuard, ReleaseOperationGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class ReleaseOperationsController {
  @Get('operations')
  @CatalogueOperation('release.operations.list')
  @ApiOperation({
    summary: 'List catalogued operations and their admission state',
  })
  @ApiOkResponse({ type: ReleaseOperationsPageDto })
  list(@Query() query: SaasLifecyclePageQueryDto): ReleaseOperationsPageDto {
    return listReleaseOperations(query.limit ?? 25, query.after ?? 0);
  }
}
