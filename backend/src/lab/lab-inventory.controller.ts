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
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { LabService } from './lab.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  CreateMaintenanceDto,
  CreateChemicalDto,
  UpdateChemicalDto,
} from './dto/lab.dto';
import { LAB_INVENTORY_MANAGER_ROLES, LAB_OPERATOR_ROLES } from './lab-access';

@ApiTags('Lab')
@ApiBearerAuth('supabase-jwt')
@Controller('lab')
@UseGuards(SupabaseGuard, RolesGuard)
export class LabInventoryController {
  constructor(private readonly labService: LabService) {}

  // ========== MAINTENANCE ==========

  @Post('maintenance')
  @Roles(...LAB_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Create a maintenance record' })
  @ApiResponse({ status: 201, description: 'Maintenance record created' })
  createMaintenance(@Body() data: CreateMaintenanceDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.createMaintenance({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('maintenance')
  @Roles(...LAB_OPERATOR_ROLES)
  @ApiOperation({ summary: 'List maintenance records' })
  @ApiResponse({ status: 200, description: 'List of maintenance records' })
  findAllMaintenance(
    @Req() req: Request,
    @Query('equipmentId') equipmentId?: string,
    @Query('status') status?: string,
    @Query('limit') limit?: string,
    @Query('page') page?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.findAllMaintenance(tenantId, {
      equipmentId,
      status,
      limit: limit ? Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100) : 50,
      page: page ? Math.max(parseInt(page, 10) || 1, 1) : 1,
    });
  }

  @Post('maintenance/:id/complete')
  @Roles(...LAB_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Complete a maintenance record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Maintenance completed' })
  completeMaintenance(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.completeMaintenance(id, tenantId);
  }

  // ========== CHEMICALS ==========

  @Post('chemicals')
  @Roles(...LAB_INVENTORY_MANAGER_ROLES)
  @ApiOperation({ summary: 'Add a chemical to inventory' })
  @ApiResponse({ status: 201, description: 'Chemical added' })
  createChemical(@Body() data: CreateChemicalDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.createChemical({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('chemicals')
  @Roles(...LAB_OPERATOR_ROLES)
  @ApiOperation({ summary: 'List chemicals in inventory' })
  @ApiResponse({ status: 200, description: 'List of chemicals' })
  findAllChemicals(
    @Req() req: Request,
    @Query('category') category?: string,
    @Query('lowStock') lowStock?: string,
    @Query('limit') limit?: string,
    @Query('page') page?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.findAllChemicals(tenantId, {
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
  @ApiResponse({ status: 200, description: 'Chemical updated' })
  updateChemical(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateChemicalDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.updateChemical(id, tenantId, data);
  }

  // ========== STATS ==========

  @Get('stats')
  @Roles(...LAB_OPERATOR_ROLES)
  @ApiOperation({ summary: 'Get lab statistics' })
  @ApiResponse({ status: 200, description: 'Lab statistics' })
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.getStats(tenantId);
  }
}
