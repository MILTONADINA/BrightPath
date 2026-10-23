import {
  Controller,
  Post,
  Body,
  Param,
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
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AssignDriverToVehicleDto } from './dto/transport.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Transport')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportAssignmentsController {
  constructor(private readonly transportService: TransportService) {}

  @Post('drivers/:driverId/assign-vehicle')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Assign a driver to a vehicle' })
  @ApiParam({ name: 'driverId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Driver assigned to vehicle' })
  assignDriverToVehicle(
    @Param('driverId', ParseUUIDPipe) driverId: string,
    @Body() data: AssignDriverToVehicleDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.assignDriverToVehicle(
      { driverId, vehicleId: data.vehicleId, tenantId },
      requireActorId(req.user?.sub),
    );
  }

  @Post('driver-assignments/:id/end')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'End a driver-vehicle assignment' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Assignment ended' })
  endDriverAssignment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.endDriverAssignment(
      id,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }
}
