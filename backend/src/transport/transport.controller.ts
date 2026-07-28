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
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateVehicleDto, UpdateVehicleDto } from './dto/transport.dto';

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
  @ApiQuery({
    name: 'serviceDue',
    required: false,
    enum: ['true', 'false'],
    description: 'Only vehicles whose next service date has arrived or passed',
  })
  @ApiResponse({ status: 200, description: 'List of vehicles' })
  findAllVehicles(
    @Req() req: Request,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('serviceDue') serviceDue?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    // The portal's "vehicles due service" view sends ?serviceDue=true; before it
    // was declared here it was dropped and the endpoint returned the whole fleet.
    return this.transportService.findAllVehicles(tenantId, {
      status,
      search,
      serviceDue: serviceDue === 'true',
    });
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
}
