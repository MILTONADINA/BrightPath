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
  CreateRouteDto,
  UpdateRouteDto,
  CreateRouteStopDto,
  UpdateRouteStopDto,
  ReorderStopsDto,
} from './dto/transport.dto';

@ApiTags('Transport')
@ApiBearerAuth('supabase-jwt')
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportRoutesController {
  constructor(private readonly transportService: TransportService) {}

  // ========== ROUTES ==========
  @Post('routes')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a transport route' })
  @ApiResponse({ status: 201, description: 'Route created' })
  createRoute(@Body() data: CreateRouteDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.transportService.createRoute({ ...data, tenant_id: tenantId });
  }

  @Get('routes')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'List all routes' })
  @ApiResponse({ status: 200, description: 'List of routes' })
  findAllRoutes(
    @Req() req: Request,
    @Query('vehicleRegistration') vehicleRegistration?: string,
    @Query('active') active?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.findAllRoutes(tenantId, {
      vehicleRegistration,
      active: active === 'true' ? true : active === 'false' ? false : undefined,
    });
  }

  @Get('routes/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'Get route by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Route details' })
  findRoute(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.findRouteById(id, tenantId);
  }

  @Patch('routes/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a route' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Route updated' })
  updateRoute(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateRouteDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.updateRoute(id, tenantId, data);
  }

  @Delete('routes/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a route' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Route deleted' })
  deleteRoute(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.deleteRoute(id, tenantId);
  }

  // ========== ROUTE STOPS ==========
  @Post('routes/:routeId/stops')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Add a stop to a route' })
  @ApiParam({ name: 'routeId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Route stop added' })
  addRouteStop(
    @Param('routeId', ParseUUIDPipe) routeId: string,
    @Body() data: CreateRouteStopDto,
  ) {
    return this.transportService.addRouteStop({ ...data, route_id: routeId });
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
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.updateRouteStop(id, tenantId, data);
  }

  @Delete('stops/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete a route stop' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Route stop deleted' })
  deleteRouteStop(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.deleteRouteStop(id, tenantId);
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
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.reorderRouteStops(
      routeId,
      data.stops,
      tenantId,
    );
  }
}
