import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { AlumniService } from './alumni.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateAlumniDto,
  UpdateAlumniDto,
  ConvertToAlumniDto,
} from './dto/alumni.dto';
import { AlumniListQueryDto } from './dto/alumni-list-query.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { alumniRouteScopeArgs } from './alumni-route-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { admitLegacyAlumniListQuery } from './alumni-legacy-directory.helper';
import { legacyRouteDisabled } from './alumni-onboarding-events-contribution.helper';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniController {
  constructor(private readonly alumniService: AlumniService) {}

  /**
   * FR-002 / BPB-ALUMNI-PROFILE-CONSENT: a profile may only result from the
   * invitation and identity-binding flow, so this direct writer is disposed.
   */
  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Disabled (FR-002): profiles only via invitation and binding; RELEASE.OPERATION.DISABLED',
  })
  @ApiResponse({ status: 404, description: 'RELEASE.OPERATION.DISABLED' })
  createAlumni(@Body() _data: CreateAlumniDto): never {
    throw legacyRouteDisabled();
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all alumni' })
  @ApiResponse({ status: 200, description: 'List of alumni' })
  @ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED: `search` (directory use) moved to GET /alumni/directory (feature 45)' })
  findAllAlumni(
    @Req() req: RoleScopedRequest,
    @Query() query: AlumniListQueryDto = {},
  ) {
    const admitted = admitLegacyAlumniListQuery(query);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService
      .findAllAlumni(tenantId, admitted, ...alumniRouteScopeArgs(req))
      .then((result) => ({
        success: true,
        data: result.data,
        meta: result.meta,
      }));
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get alumni by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Alumni details' })
  findAlumni(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.findAlumniById(
      id,
      tenantId,
      ...alumniRouteScopeArgs(req),
    );
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an alumni record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Alumni record updated' })
  updateAlumni(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateAlumniDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.updateAlumni(
      id,
      tenantId,
      data,
      ...alumniRouteScopeArgs(req),
    );
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an alumni record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Alumni record deleted' })
  deleteAlumni(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.deleteAlumni(
      id,
      tenantId,
      ...alumniRouteScopeArgs(req),
    );
  }
  @Post('convert/:studentId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Disabled (FR-002): replaced by eligibility and invitation; RELEASE.OPERATION.DISABLED',
  })
  @ApiParam({ name: 'studentId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 404, description: 'RELEASE.OPERATION.DISABLED' })
  convertToAlumni(
    @Param('studentId', ParseUUIDPipe) _studentId: string,
    @Body() _data: ConvertToAlumniDto,
  ): never {
    throw legacyRouteDisabled();
  }
}
