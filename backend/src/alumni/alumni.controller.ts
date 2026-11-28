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
import { findAllAlumniRoute } from './alumni-routes.helper';
import { legacyRouteDisabled } from './alumni-onboarding-events-contribution.helper';
import * as docs from './alumni.swagger';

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
  @ApiOperation(docs.CREATE_ALUMNI_OPERATION)
  @ApiResponse(docs.CREATE_ALUMNI_RESPONSE)
  createAlumni(@Body() _data: CreateAlumniDto): never {
    throw legacyRouteDisabled();
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation(docs.FIND_ALL_ALUMNI_OPERATION)
  @ApiResponse(docs.FIND_ALL_ALUMNI_RESPONSE)
  @ApiNotFoundResponse(docs.FIND_ALL_ALUMNI_NOT_FOUND)
  findAllAlumni(
    @Req() req: RoleScopedRequest,
    @Query() query: AlumniListQueryDto = {},
  ) {
    return findAllAlumniRoute(this.alumniService, req, query);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation(docs.FIND_ALUMNI_OPERATION)
  @ApiParam(docs.FIND_ALUMNI_PARAM)
  @ApiResponse(docs.FIND_ALUMNI_RESPONSE)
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
  @ApiOperation(docs.UPDATE_ALUMNI_OPERATION)
  @ApiParam(docs.UPDATE_ALUMNI_PARAM)
  @ApiResponse(docs.UPDATE_ALUMNI_RESPONSE)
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
  @ApiOperation(docs.DELETE_ALUMNI_OPERATION)
  @ApiParam(docs.DELETE_ALUMNI_PARAM)
  @ApiResponse(docs.DELETE_ALUMNI_RESPONSE)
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
  @ApiOperation(docs.CONVERT_TO_ALUMNI_OPERATION)
  @ApiParam(docs.CONVERT_TO_ALUMNI_PARAM)
  @ApiResponse(docs.CONVERT_TO_ALUMNI_RESPONSE)
  convertToAlumni(
    @Param('studentId', ParseUUIDPipe) _studentId: string,
    @Body() _data: ConvertToAlumniDto,
  ): never {
    throw legacyRouteDisabled();
  }
}
