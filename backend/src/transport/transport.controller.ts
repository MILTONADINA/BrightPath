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
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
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
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
type RoleAwareRequest = Request & { authorizedRoles?: string[] };
@ApiTags('Transport')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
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
        requireActorId(req.user?.sub),
        tenantId,
      );
      return Promise.all(
        vehicleIds.map((id) =>
          this.transportService.findVehicleById(
            id,
            tenantId,
            requireActorId(req.user?.sub),
          ),
        ),
      );
    }
    return this.transportService.findAllVehicles(
      tenantId,
      requireActorId(req.user?.sub),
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
  @ApiOperation({ summary: 'Get vehicle by ID' })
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
  @ApiOperation({ summary: 'Update a vehicle' })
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
  deleteVehicle(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.deleteVehicle(
      id,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }
}
