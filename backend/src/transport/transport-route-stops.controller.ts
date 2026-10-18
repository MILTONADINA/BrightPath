import {
  Controller,
  Post,
  Patch,
  Delete,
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
import {
  CreateRouteStopDto,
  UpdateRouteStopDto,
  ReorderStopsDto,
} from './dto/transport.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Transport')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportRouteStopsController {
  constructor(private readonly transportService: TransportService) {}

  // ========== ROUTE STOPS ==========
  @Post('routes/:routeId/stops')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Add a stop to a route' })
  @ApiParam({ name: 'routeId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Route stop added' })
  addRouteStop(
    @Param('routeId', ParseUUIDPipe) routeId: string,
    @Body() data: CreateRouteStopDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.addRouteStop(
      routeId,
      tenantId,
      data,
      requireActorId(req.user?.sub),
    );
  }

  @Patch('stops/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a route stop' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Route stop updated' })
  updateRouteStop(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateRouteStopDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.updateRouteStop(
      id,
      tenantId,
      data,
      requireActorId(req.user?.sub),
    );
  }

  @Delete('stops/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete a route stop' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Route stop deleted' })
  deleteRouteStop(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.deleteRouteStop(
      id,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }

  @Post('routes/:routeId/stops/reorder')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Reorder stops on a route' })
  @ApiParam({ name: 'routeId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Stops reordered' })
  reorderStops(
    @Param('routeId', ParseUUIDPipe) routeId: string,
    @Body() data: ReorderStopsDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.reorderRouteStops(
      routeId,
      data.stops,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }
}
