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
} from '@nestjs/swagger';
import { Request } from 'express';
import { LabService } from './lab.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateEquipmentDto,
  UpdateEquipmentDto,
  UpdateEquipmentStatusDto,
  CreateMaintenanceDto,
  CreateChemicalDto,
  UpdateChemicalDto,
} from './dto/lab.dto';

@ApiTags('Lab')
@ApiBearerAuth('supabase-jwt')
@Controller('lab')
@UseGuards(SupabaseGuard, RolesGuard)
export class LabController {
  constructor(private readonly labService: LabService) {}

  // ========== EQUIPMENT ==========

  @ApiOperation({ summary: 'Create lab equipment record' })
  @ApiResponse({ status: 201, description: 'Create lab equipment record' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post('equipment')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create lab equipment' })
  @ApiResponse({ status: 201, description: 'Equipment created' })
  createEquipment(
    @Body() data: CreateEquipmentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.createEquipment({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('equipment')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List lab equipment' })
  @ApiResponse({ status: 200, description: 'List of equipment' })
  findAllEquipment(
    @Req() req: Request,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('category') category?: string,
    @Query('limit') limit?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.findAllEquipment(tenantId, {
      search,
      status,
      category,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Get('equipment/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get equipment by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Equipment details' })
  findEquipment(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.findEquipmentById(id, tenantId);
  }

  @Patch('equipment/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update lab equipment' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Equipment updated' })
  updateEquipment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateEquipmentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.updateEquipment(id, tenantId, data);
  }

  @Patch('equipment/:id/status')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update equipment status' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Equipment status updated' })
  updateEquipmentStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateEquipmentStatusDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.updateEquipmentStatus(id, tenantId, data.status);
  }

  @Delete('equipment/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete lab equipment' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Equipment deleted' })
  deleteEquipment(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.deleteEquipment(id, tenantId);
  }

  // ========== MAINTENANCE ==========

  @Post('maintenance')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a maintenance record' })
  @ApiResponse({ status: 201, description: 'Maintenance record created' })
  createMaintenance(
    @Body() data: CreateMaintenanceDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.createMaintenance({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('maintenance')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List maintenance records' })
  @ApiResponse({ status: 200, description: 'List of maintenance records' })
  findAllMaintenance(
    @Req() req: Request,
    @Query('equipmentId') equipmentId?: string,
    @Query('status') status?: string,
    @Query('limit') limit?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.findAllMaintenance(tenantId, {
      equipmentId,
      status,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Post('maintenance/:id/complete')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Complete a maintenance record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Maintenance completed' })
  completeMaintenance(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.completeMaintenance(id, tenantId);
  }

  // ========== CHEMICALS ==========

  @Post('chemicals')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Add a chemical to inventory' })
  @ApiResponse({ status: 201, description: 'Chemical added' })
  createChemical(
    @Body() data: CreateChemicalDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.createChemical({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('chemicals')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List chemicals in inventory' })
  @ApiResponse({ status: 200, description: 'List of chemicals' })
  findAllChemicals(
    @Req() req: Request,
    @Query('category') category?: string,
    @Query('lowStock') lowStock?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.findAllChemicals(tenantId, {
      category,
      lowStock: lowStock === 'true',
    });
  }

  @Patch('chemicals/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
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
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get lab statistics' })
  @ApiResponse({ status: 200, description: 'Lab statistics' })
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.getStats(tenantId);
  }
}
