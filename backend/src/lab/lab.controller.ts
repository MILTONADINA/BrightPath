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
} from '@nestjs/common';
import { Request } from 'express';
import { LabService } from './lab.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Prisma } from '@prisma/client';

@Controller('lab')
@UseGuards(SupabaseGuard, RolesGuard)
export class LabController {
  constructor(private readonly labService: LabService) {}

  // ========== EQUIPMENT ==========

  @Post('equipment')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createEquipment(
    @Body() data: Prisma.lab_equipmentUncheckedCreateInput,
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
  findEquipment(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.findEquipmentById(id, tenantId);
  }

  @Patch('equipment/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateEquipment(
    @Param('id') id: string,
    @Body() data: Prisma.lab_equipmentUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.updateEquipment(id, tenantId, data);
  }

  @Patch('equipment/:id/status')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  updateEquipmentStatus(
    @Param('id') id: string,
    @Body('status') status: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.updateEquipmentStatus(id, tenantId, status);
  }

  @Delete('equipment/:id')
  @Roles(UserRole.ADMIN)
  deleteEquipment(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.deleteEquipment(id, tenantId);
  }

  // ========== MAINTENANCE ==========

  @Post('maintenance')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  createMaintenance(
    @Body() data: Prisma.lab_maintenanceUncheckedCreateInput,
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
  completeMaintenance(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.completeMaintenance(id, tenantId);
  }

  // ========== CHEMICALS ==========

  @Post('chemicals')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createChemical(
    @Body() data: Prisma.lab_chemicalsUncheckedCreateInput,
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
  updateChemical(
    @Param('id') id: string,
    @Body() data: Prisma.lab_chemicalsUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.updateChemical(id, tenantId, data);
  }

  // ========== STATS ==========

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.getStats(tenantId);
  }
}
