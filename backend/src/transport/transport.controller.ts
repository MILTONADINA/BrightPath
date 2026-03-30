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
  AssignDriverToVehicleDto,
  CreateRouteDto,
  UpdateRouteDto,
  CreateRouteStopDto,
  UpdateRouteStopDto,
  ReorderStopsDto,
  AssignStudentDto,
} from './dto/transport.dto';

@ApiTags('Transport')
@ApiBearerAuth('supabase-jwt')
@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportController {
  constructor(private readonly transportService: TransportService) {}

  // ========== VEHICLES ==========
  @ApiOperation({ summary: 'Create transport vehicle' })
  @ApiResponse({ status: 201, description: 'Create transport vehicle' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post('vehicles')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a vehicle' })
  @ApiResponse({ status: 201, description: 'Vehicle created' })
  createVehicle(
    @Body() data: CreateVehicleDto,
    @Req() req: Request,
  ) {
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
  createDriver(
    @Body() data: CreateDriverDto,
    @Req() req: Request,
  ) {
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

  // ========== DRIVER-VEHICLE ASSIGNMENTS ==========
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
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.assignDriverToVehicle({
      driverId,
      vehicleId: data.vehicleId,
      tenantId,
    });
  }

  @Post('driver-assignments/:id/end')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'End a driver-vehicle assignment' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Assignment ended' })
  endDriverAssignment(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.endDriverAssignment(id, tenantId);
  }

  // ========== ROUTES ==========
  @Post('routes')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a transport route' })
  @ApiResponse({ status: 201, description: 'Route created' })
  createRoute(
    @Body() data: CreateRouteDto,
    @Req() req: Request,
  ) {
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
    // route_stops doesn't have tenant_id field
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
  ) {
    return this.transportService.reorderRouteStops(routeId, data.stops);
  }

  // ========== STUDENT ASSIGNMENTS ==========
  @Post('assignments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Assign a student to a transport route' })
  @ApiResponse({ status: 201, description: 'Student assigned to route' })
  assignStudent(
    @Body() data: AssignStudentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.assignStudentToRoute({ ...data, tenantId });
  }

  @Delete('assignments/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Remove student from transport route' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student removed from route' })
  removeStudentAssignment(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.removeStudentFromRoute(id, tenantId);
  }

  @Get('assignments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List student transport assignments' })
  @ApiResponse({ status: 200, description: 'List of student assignments' })
  findAssignments(
    @Req() req: Request,
    @Query('routeId') routeId?: string,
    @Query('studentId') studentId?: string,
    @Query('active') active?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.findStudentAssignments(tenantId, {
      routeId,
      studentId,
      active: active === 'true' ? true : active === 'false' ? false : undefined,
    });
  }

  // ========== STATS ==========
  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get transport statistics' })
  @ApiResponse({ status: 200, description: 'Transport statistics' })
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.getTransportStats(tenantId);
  }
}
