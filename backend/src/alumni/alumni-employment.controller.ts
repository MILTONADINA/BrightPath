import {
  Controller,
  Post,
  Patch,
  Delete,
  Body,
  Param,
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
} from '@nestjs/swagger';
import { AlumniService } from './alumni.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateEmploymentDto, UpdateEmploymentDto } from './dto/alumni.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { alumniRouteScopeArgs } from './alumni-route-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniEmploymentController {
  constructor(private readonly alumniService: AlumniService) {}

  @Post(':alumniId/employment')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Add employment record for alumni' })
  @ApiParam({ name: 'alumniId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Employment record added' })
  addEmployment(
    @Param('alumniId', ParseUUIDPipe) alumniId: string,
    @Body() data: CreateEmploymentDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.addEmployment(
      tenantId,
      {
        ...data,
        alumni_id: alumniId,
      },
      ...alumniRouteScopeArgs(req),
    );
  }

  @Patch('employment/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an employment record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Employment record updated' })
  updateEmployment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateEmploymentDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.updateEmployment(
      id,
      tenantId,
      data,
      ...alumniRouteScopeArgs(req),
    );
  }

  @Delete('employment/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete an employment record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Employment record deleted' })
  deleteEmployment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.deleteEmployment(
      id,
      tenantId,
      ...alumniRouteScopeArgs(req),
    );
  }
}
