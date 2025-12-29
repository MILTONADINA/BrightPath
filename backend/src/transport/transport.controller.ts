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
} from '@nestjs/common';
import { Request } from 'express';
import { TransportService } from './transport.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Prisma } from '@prisma/client';

@Controller('transport')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportController {
  constructor(private readonly transportService: TransportService) {}

  // ========== VEHICLES ==========
  @Post('vehicles')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createVehicle(
    @Body() data: Prisma.transport_vehiclesUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.transportService.createVehicle({
      ...data,
      tenant_id: tenantId,
    });
  }

  @Get('vehicles')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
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
  findVehicle(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.findVehicleById(id, tenantId);
  }

  @Patch('vehicles/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateVehicle(
    @Param('id') id: string,
    @Body() data: Prisma.transport_vehiclesUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.updateVehicle(id, tenantId, data);
  }

  @Delete('vehicles/:id')
  @Roles(UserRole.ADMIN)
  deleteVehicle(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.deleteVehicle(id, tenantId);
  }

  // ========== DRIVERS ==========
  @Post('drivers')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createDriver(
    @Body() data: Prisma.transport_driversUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.transportService.createDriver({ ...data, tenant_id: tenantId });
  }

  @Get('drivers')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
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
  findDriver(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.findDriverById(id, tenantId);
  }

  @Patch('drivers/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateDriver(
    @Param('id') id: string,
    @Body() data: Prisma.transport_driversUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.updateDriver(id, tenantId, data);
  }

  @Delete('drivers/:id')
  @Roles(UserRole.ADMIN)
  deleteDriver(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.deleteDriver(id, tenantId);
  }

  // ========== DRIVER-VEHICLE ASSIGNMENTS ==========
  @Post('drivers/:driverId/assign-vehicle')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  assignDriverToVehicle(
    @Param('driverId') driverId: string,
    @Body() data: { vehicleId: string },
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
  endDriverAssignment(@Param('id') id: string) {
    return this.transportService.endDriverAssignment(id);
  }

  // ========== ROUTES ==========
  @Post('routes')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  createRoute(
    @Body() data: Prisma.transport_routesUncheckedCreateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new Error('Tenant ID is required');
    return this.transportService.createRoute({ ...data, tenant_id: tenantId });
  }

  @Get('routes')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT)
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
  findRoute(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.findRouteById(id, tenantId);
  }

  @Patch('routes/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateRoute(
    @Param('id') id: string,
    @Body() data: Prisma.transport_routesUncheckedUpdateInput,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.updateRoute(id, tenantId, data);
  }

  @Delete('routes/:id')
  @Roles(UserRole.ADMIN)
  deleteRoute(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.deleteRoute(id, tenantId);
  }

  // ========== ROUTE STOPS ==========
  @Post('routes/:routeId/stops')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  addRouteStop(
    @Param('routeId') routeId: string,
    @Body() data: Prisma.route_stopsUncheckedCreateInput,
  ) {
    // route_stops doesn't have tenant_id field
    return this.transportService.addRouteStop({ ...data, route_id: routeId });
  }

  @Patch('stops/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  updateRouteStop(
    @Param('id') id: string,
    @Body() data: Prisma.route_stopsUncheckedUpdateInput,
  ) {
    return this.transportService.updateRouteStop(id, data);
  }

  @Delete('stops/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  deleteRouteStop(@Param('id') id: string) {
    return this.transportService.deleteRouteStop(id);
  }

  @Post('routes/:routeId/stops/reorder')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  reorderStops(
    @Param('routeId') routeId: string,
    @Body() data: { stops: { stopId: string; order: number }[] },
  ) {
    return this.transportService.reorderRouteStops(routeId, data.stops);
  }

  // ========== STUDENT ASSIGNMENTS ==========
  @Post('assignments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  assignStudent(
    @Body()
    data: {
      studentId: string;
      routeId: string;
      stopId?: string;
      pickupTime?: string;
      dropoffTime?: string;
    },
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.assignStudentToRoute({ ...data, tenantId });
  }

  @Delete('assignments/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  removeStudentAssignment(@Param('id') id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.removeStudentFromRoute(id, tenantId);
  }

  @Get('assignments')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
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
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.transportService.getTransportStats(tenantId);
  }
}
