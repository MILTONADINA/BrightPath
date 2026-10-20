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
import { ApiOperation, ApiParam } from '@nestjs/swagger';
import { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateRouteStopDto,
  UpdateRouteStopDto,
  ReorderStopsDto,
} from './dto/transport.dto';
import {
  PublishRouteDto,
  RoutePublishResponse,
  RouteVersionListQueryDto,
  RouteVersionsResponse,
} from './dto/transport-trips.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { TRANSPORT_OPERATION_ROLES } from './transport-read-organization-scope.helper';
import {
  listVersionsForRequest,
  publishRouteForRequest,
} from './transport-route-stops-helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { TransportDeleteResponse } from './transport-conflict-response.swagger';
import { TransportReorderResponse } from './transport-reorder-response.swagger';
import { RouteStopResponse } from './transport-write-response.swagger';
import { TransportByIdErrors } from './transport-client-error-response.swagger';
import { TransportTenantScopedApi } from './transport-tenant-controller.swagger';
@TransportTenantScopedApi()
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportRouteStopsController {
  constructor(private readonly transportService: TransportService) {}

  @Post('routes/:routeId/stops')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Add a stop to a route' })
  @ApiParam({ name: 'routeId', type: 'string', format: 'uuid' })
  @RouteStopResponse(201, 'Route')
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
  @RouteStopResponse(200, 'Route stop')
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
  @TransportDeleteResponse('Route stop deleted', 'stopHasAssignments')
  @TransportByIdErrors('Route stop')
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
  @TransportReorderResponse()
  @TransportByIdErrors('Route')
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

  @Post('routes/:routeId/publish')
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Publish the next immutable route version' })
  @RoutePublishResponse()
  @TransportByIdErrors('Route', 'routeId')
  publishRoute(
    @Param('routeId', ParseUUIDPipe) routeId: string,
    @Body() dto: PublishRouteDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return publishRouteForRequest(this.transportService, routeId, dto, req);
  }

  @Get('routes/:routeId/versions')
  @Roles(...TRANSPORT_OPERATION_ROLES)
  @ApiOperation({ summary: 'Route version history plus the draft projection' })
  @RouteVersionsResponse()
  @TransportByIdErrors('Route', 'routeId')
  listRouteVersions(
    @Param('routeId', ParseUUIDPipe) routeId: string,
    @Query() query: RouteVersionListQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return listVersionsForRequest(this.transportService, routeId, query, req);
  }
}
