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
import { ApiOperation, ApiParam } from '@nestjs/swagger';
import { Request } from 'express';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { UpdateVehicleDto } from './dto/transport.dto';
import { ListTransportVehiclesQueryDto } from './dto/list-transport-vehicles-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import {
  assignedTransportIds,
  assertAssignedTransportId,
  requiresDriverAssignment,
} from './transport-driver-scope.helper';
import {
  TRANSPORT_VEHICLE_DETAIL_ROLES,
  TRANSPORT_VEHICLE_LIST_ROLES,
} from './transport-read-organization-scope.helper';
import { assignedVehicleFilters } from './transport-assigned-vehicle-page.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  TransportVehicleDetailResponse,
  TransportVehicleListResponse,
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
  @TransportVehicleListResponse()
  async findAllVehicles(
    @Req() req: RoleAwareRequest,
    @Query()
    query: ListTransportVehiclesQueryDto = new ListTransportVehiclesQueryDto(),
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actor = requireActorId(req.user?.sub);
    const filters = {
      status: query.status,
      search: query.search,
      serviceDue: query.serviceDue === true,
      page: query.page,
      limit: query.limit,
    };
    if (!requiresDriverAssignment(req.authorizedRoles)) {
      return this.transportService.findAllVehicles(tenantId, actor, filters);
    }
    const { vehicleIds } = await assignedTransportIds(
      this.prisma,
      actor,
      tenantId,
    );
    return this.transportService.findAllVehicles(
      tenantId,
      actor,
      assignedVehicleFilters(vehicleIds, filters),
      TRANSPORT_VEHICLE_DETAIL_ROLES,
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
        requireActorId(req.user?.sub),
        tenantId,
        'vehicle',
        id,
      );
    }
    return this.transportService.findVehicleById(
      id,
      tenantId,
      requireActorId(req.user?.sub),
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
      requireActorId(req.user?.sub),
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
      requireActorId(req.user?.sub),
    );
  }
}
