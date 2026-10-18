import {
  Controller,
  Body,
  Get,
  Patch,
  Delete,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiQuery } from '@nestjs/swagger';
import { Request } from 'express';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { UpdateVehicleDto } from './dto/transport.dto';
import { PrismaService } from '../prisma/prisma.service';
import {
  assignedTransportIds,
  assertAssignedTransportId,
  requiresDriverAssignment,
} from './transport-driver-scope.helper';
import { TRANSPORT_VEHICLE_LIST_ROLES } from './transport-read-organization-scope.helper';
import { requireTenantId } from './transport-require-tenant.helper';
import {
  TransportVehicleDetailResponse,
  TransportVehicleUpdateResponse,
} from './transport-read-response.swagger';
import { TransportDeleteResponse } from './transport-conflict-response.swagger';
import { TransportByIdErrors } from './transport-client-error-response.swagger';
import { TransportTenantScopedApi } from './transport-tenant-controller.swagger';

type RoleAwareRequest = Request & { authorizedRoles?: string[] };

@TransportTenantScopedApi()
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportController {
  constructor(
    private readonly transportService: TransportService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('vehicles')
  @Roles(...TRANSPORT_VEHICLE_LIST_ROLES, UserRole.DRIVER)
  @ApiOperation({ summary: 'List all vehicles' })
  @ApiQuery({
    name: 'serviceDue',
    required: false,
    enum: ['true', 'false'],
    description: 'Only vehicles whose next service date has arrived or passed',
  })
  async findAllVehicles(
    @Req() req: RoleAwareRequest,
    @Query('status') status?: string,
    @Query('search') search?: string,
    @Query('serviceDue') serviceDue?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    if (requiresDriverAssignment(req.authorizedRoles)) {
      const { vehicleIds } = await assignedTransportIds(
        this.prisma,
        req.user?.sub ?? '',
        tenantId,
      );
      return Promise.all(
        vehicleIds.map((id) =>
          this.transportService.findVehicleById(
            id,
            tenantId,
            req.user?.sub ?? '',
          ),
        ),
      );
    }
    return this.transportService.findAllVehicles(
      tenantId,
      req.user?.sub ?? '',
      { status, search, serviceDue: serviceDue === 'true' },
    );
  }

  @Get('vehicles/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.TRANSPORT_OFFICER,
    UserRole.DRIVER,
  )
  @TransportVehicleDetailResponse()
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  async findVehicle(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleAwareRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    if (requiresDriverAssignment(req.authorizedRoles)) {
      await assertAssignedTransportId(
        this.prisma,
        req.user?.sub ?? '',
        tenantId,
        'vehicle',
        id,
      );
    }
    return this.transportService.findVehicleById(
      id,
      tenantId,
      req.user?.sub ?? '',
    );
  }

  @Patch('vehicles/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @TransportVehicleUpdateResponse()
  @TransportByIdErrors('Vehicle')
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  updateVehicle(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateVehicleDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.updateVehicle(
      id,
      tenantId,
      data,
      req.user?.sub ?? '',
    );
  }

  @Delete('vehicles/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a vehicle' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @TransportDeleteResponse('Vehicle deleted', 'vehicleHasHistory')
  @TransportByIdErrors('Vehicle')
  deleteVehicle(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.deleteVehicle(
      id,
      tenantId,
      req.user?.sub ?? '',
    );
  }
}
