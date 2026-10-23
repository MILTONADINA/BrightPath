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
import { ApiOperation } from '@nestjs/swagger';
import { Request } from 'express';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { UpdateRouteDto } from './dto/transport.dto';
import { PrismaService } from '../prisma/prisma.service';
import {
  assignedTransportIds,
  assertAssignedTransportId,
  requiresDriverAssignment,
} from './transport-driver-scope.helper';
import {
  TRANSPORT_ROUTE_DETAIL_ROLES,
  TRANSPORT_ROUTE_LIST_ROLES,
} from './transport-read-organization-scope.helper';
import { TransportRouteListQueryDto } from './dto/transport-route-list-query.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  TransportRouteDetailResponse,
  TransportRouteListResponse,
  TransportRouteUpdateResponse,
} from './transport-read-response.swagger';
import {
  TransportDeleteResponse,
  TransportUnavailableResponse,
} from './transport-conflict-response.swagger';
import { TransportByIdErrors } from './transport-client-error-response.swagger';
import { ROUTE_ROSTER_ROLES } from './transport-routes-scoped-write.helper';
import { TransportTenantScopedApi } from './transport-tenant-controller.swagger';
type RoleAwareRequest = Request & { authorizedRoles?: string[] };
const STAFF_ROSTER_ROLES = new Set<string>(ROUTE_ROSTER_ROLES);
@TransportTenantScopedApi()
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportRoutesController {
  constructor(
    private readonly transportService: TransportService,
    private readonly prisma: PrismaService,
  ) {}
  @Get('routes')
  @Roles(...TRANSPORT_ROUTE_LIST_ROLES, UserRole.DRIVER)
  @TransportRouteListResponse()
  async findAllRoutes(
    @Req() req: RoleAwareRequest,
    @Query() query: TransportRouteListQueryDto = {},
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    if (requiresDriverAssignment(req.authorizedRoles)) {
      const { routeIds } = await assignedTransportIds(
        this.prisma,
        requireActorId(req.user?.sub),
        tenantId,
      );
      return this.transportService.findAssignedRoutePage(
        tenantId,
        routeIds,
        query,
      );
    }
    return this.transportService.findAllRoutes(
      tenantId,
      requireActorId(req.user?.sub),
      query,
    );
  }
  @Get('routes/:id')
  @Roles(...TRANSPORT_ROUTE_DETAIL_ROLES)
  @TransportRouteDetailResponse()
  async findRoute(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleAwareRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    if (requiresDriverAssignment(req.authorizedRoles)) {
      await assertAssignedTransportId(
        this.prisma,
        requireActorId(req.user?.sub),
        tenantId,
        'route',
        id,
      );
    }
    const includeRoster = (req.userRoles ?? []).some((r) =>
      STAFF_ROSTER_ROLES.has(r),
    );
    return this.transportService.findRouteById(
      id,
      tenantId,
      includeRoster,
      requireActorId(req.user?.sub),
    );
  }

  @Patch('routes/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @TransportRouteUpdateResponse()
  updateRoute(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateRouteDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.updateRoute(
      id,
      tenantId,
      data,
      requireActorId(req.user?.sub),
    );
  }

  @Delete('routes/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a route' })
  @TransportDeleteResponse(
    'Route deleted',
    'routeHasAssignments',
    'routeHasVersions',
  )
  @TransportByIdErrors('Route', 'id')
  @TransportUnavailableResponse()
  deleteRoute(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.transportService.deleteRoute(
      id,
      tenantId,
      requireActorId(req.user?.sub),
    );
  }
}
