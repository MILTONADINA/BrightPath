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
} from './dto/lab.dto';

@ApiTags('Lab')
@ApiBearerAuth('supabase-jwt')
@Controller('lab')
@UseGuards(SupabaseGuard, RolesGuard)
export class LabController {
  constructor(private readonly labService: LabService) {}

  // ========== EQUIPMENT ==========

  @Post('equipment')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create lab equipment' })
  @ApiResponse({ status: 201, description: 'Equipment created' })
  createEquipment(@Body() data: CreateEquipmentDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.createEquipment(
      { ...data, tenant_id: tenantId },
      req.user?.sub ?? '',
    );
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
    @Query('page') page?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.labService.findAllEquipment(tenantId, {
      search,
      status,
      category,
      // Clamp client-supplied limit: cap at 100, default 50, ignore NaN/<=0.
      limit: limit ? Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100) : 50,
      page: page ? Math.max(parseInt(page, 10) || 1, 1) : 1,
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
}
