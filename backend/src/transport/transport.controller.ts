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
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateVehicleDto,
  UpdateVehicleDto,
  CreateDriverDto,
  UpdateDriverDto,
} from './dto/transport.dto';

@ApiTags('Transport')
@ApiBearerAuth('supabase-jwt')
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportController {
  constructor(private readonly transportService: TransportService) {}

  // ========== VEHICLES ==========
  @Post('vehicles')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a vehicle' })
  @ApiResponse({ status: 201, description: 'Vehicle created' })
  createVehicle(@Body() data: CreateVehicleDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.transportService.createVehicle({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('vehicles')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all vehicles' })
  @ApiResponse({ status: 200, description: 'List of vehicles' })
  findAllVehicles(
    @Req() req: Request,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.findAllVehicles(tenantId, { status, search });
  }

  @Get('vehicles/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get vehicle by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Vehicle details' })
  findVehicle(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.findVehicleById(id, tenantId);
  }

  @Patch('vehicles/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a vehicle' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Vehicle updated' })
  updateVehicle(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateVehicleDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.updateVehicle(id, tenantId, data);
  }

  @Delete('vehicles/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a vehicle' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Vehicle deleted' })
  deleteVehicle(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.deleteVehicle(id, tenantId);
  }

  // ========== DRIVERS ==========
  @Post('drivers')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a driver' })
  @ApiResponse({ status: 201, description: 'Driver created' })
  createDriver(@Body() data: CreateDriverDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.transportService.createDriver({ ...data, tenant_id: tenantId });
  }

  @Get('drivers')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all drivers' })
  @ApiResponse({ status: 200, description: 'List of drivers' })
  findAllDrivers(
    @Req() req: Request,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.findAllDrivers(tenantId, { status, search });
  }

  @Get('drivers/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get driver by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Driver details' })
  findDriver(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.findDriverById(id, tenantId);
  }

  @Patch('drivers/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a driver' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Driver updated' })
  updateDriver(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateDriverDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.updateDriver(id, tenantId, data);
  }

  @Delete('drivers/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a driver' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Driver deleted' })
  deleteDriver(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.deleteDriver(id, tenantId);
  }
}
