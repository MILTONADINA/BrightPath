import {
  Controller,
  Get,
  Post,
  Patch,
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
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { LabService } from './lab.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  CreateMaintenanceDto,
  CreateChemicalDto,
  UpdateChemicalDto,
} from './dto/lab.dto';
import { LAB_INVENTORY_MANAGER_ROLES, LAB_OPERATOR_ROLES } from './lab-access';
import { labRequestScope } from './lab-request-scope.helper';
import {
  LabMaintenanceCompleteResponse,
  LabMaintenanceCreateResponse,
  LabMaintenanceListResponse,
} from './lab-maintenance.swagger';
import { requireTenantId } from '../common/require-tenant-id';
@ApiTags('Lab')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('lab')
@UseGuards(SupabaseGuard, RolesGuard)
export class LabInventoryController {
  constructor(private readonly labService: LabService) {}
  @Post('maintenance')
  @Roles(...LAB_OPERATOR_ROLES)
  @LabMaintenanceCreateResponse()
  createMaintenance(
    @Body() data: CreateMaintenanceDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.labService.createMaintenance(
      { ...data, tenant_id: tenantId },
      labRequestScope(req),
    );
  }
  @Get('maintenance')
  @Roles(...LAB_OPERATOR_ROLES)
  @LabMaintenanceListResponse()
  findAllMaintenance(
    @Req() req: RoleScopedRequest,
    @Query('equipmentId') equipmentId?: string,
    @Query('status') status?: string,
    @Query('limit') limit?: string,
    @Query('page') page?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.labService.findAllMaintenance(tenantId, labRequestScope(req), {
      equipmentId,
      status,
      limit: limit ? Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100) : 50,
      page: page ? Math.max(parseInt(page, 10) || 1, 1) : 1,
    });
  }
  @Post('maintenance/:id/complete')
  @Roles(...LAB_OPERATOR_ROLES)
  @LabMaintenanceCompleteResponse()
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  completeMaintenance(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.labService.completeMaintenance(
      id,
      requireTenantId(req.user?.tenant_id),
      labRequestScope(req),
    );
  }

  @Post('chemicals')
  @Roles(...LAB_INVENTORY_MANAGER_ROLES)
  @ApiOperation({ summary: 'Add a chemical to inventory' })
  createChemical(
    @Body() data: CreateChemicalDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.labService.createChemical(
      { ...data, tenant_id: tenantId },
      labRequestScope(req),
    );
  }

  @Get('chemicals')
  @Roles(...LAB_OPERATOR_ROLES)
  @ApiOperation({ summary: 'List chemicals in inventory' })
  findAllChemicals(
    @Req() req: RoleScopedRequest,
    @Query('category') category?: string,
    @Query('lowStock') lowStock?: string,
    @Query('limit') limit?: string,
    @Query('page') page?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.labService.findAllChemicals(tenantId, labRequestScope(req), {
      category,
      lowStock: lowStock === 'true',
      limit: limit ? Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100) : 50,
      page: page ? Math.max(parseInt(page, 10) || 1, 1) : 1,
    });
  }

  @Patch('chemicals/:id')
  @Roles(...LAB_INVENTORY_MANAGER_ROLES)
  @ApiOperation({ summary: 'Update a chemical record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  updateChemical(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateChemicalDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.labService.updateChemical(
      id,
      tenantId,
      data,
      labRequestScope(req),
    );
  }

  @Get('stats')
  @Roles(...LAB_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Get lab statistics' })
  getStats(@Req() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.labService.getStats(tenantId, labRequestScope(req));
  }
}
