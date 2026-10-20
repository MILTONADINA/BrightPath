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
} from '@nestjs/swagger';
import { LabService } from './lab.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateEquipmentDto,
  UpdateEquipmentDto,
  UpdateEquipmentStatusDto,
} from './dto/lab.dto';
import { LAB_OPERATOR_ROLES } from './lab-access';
import { labRequestScope } from './lab-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
@ApiTags('Lab')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('lab')
@UseGuards(SupabaseGuard, RolesGuard)
export class LabController {
  constructor(private readonly labService: LabService) {}

  // ========== EQUIPMENT ==========

  @Post('equipment')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create lab equipment' })
  @ApiResponse({ status: 201, description: 'Equipment created' })
  createEquipment(
    @Body() data: CreateEquipmentDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.labService.createEquipment(
      { ...data, tenant_id: tenantId },
      labRequestScope(req),
    );
  }

  @Get('equipment')
  @Roles(...LAB_OPERATOR_ROLES)
  @ApiOperation({ summary: 'List lab equipment' })
  @ApiResponse({ status: 200, description: 'List of equipment' })
  findAllEquipment(
    @Req() req: RoleScopedRequest,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('category') category?: string,
    @Query('limit') limit?: string,
    @Query('page') page?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.labService.findAllEquipment(tenantId, labRequestScope(req), {
      search,
      status,
      category,
      limit: limit ? Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100) : 50,
      page: page ? Math.max(parseInt(page, 10) || 1, 1) : 1,
    });
  }

  @Get('equipment/:id')
  @Roles(...LAB_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Get equipment by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Equipment details' })
  findEquipment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.labService.findEquipmentById(
      id,
      tenantId,
      labRequestScope(req),
    );
  }

  @Patch('equipment/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update lab equipment' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Equipment updated' })
  updateEquipment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateEquipmentDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.labService.updateEquipment(
      id,
      tenantId,
      data,
      labRequestScope(req),
    );
  }

  @Patch('equipment/:id/status')
  @Roles(...LAB_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Update equipment status' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Equipment status updated' })
  updateEquipmentStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateEquipmentStatusDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.labService.updateEquipmentStatus(
      id,
      tenantId,
      data.status,
      labRequestScope(req),
    );
  }

  @Delete('equipment/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete lab equipment' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Equipment deleted' })
  deleteEquipment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.labService.deleteEquipment(id, tenantId, labRequestScope(req));
  }
}
