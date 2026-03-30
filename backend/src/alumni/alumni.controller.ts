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
import { Prisma } from '@prisma/client';
import { AlumniService } from './alumni.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateAlumniDto,
  UpdateAlumniDto,
  ConvertToAlumniDto,
  CreateEmploymentDto,
  UpdateEmploymentDto,
  CreateContributionDto,
  CreateEventDto,
  UpdateEventDto,
  RegisterForEventDto,
} from './dto/alumni.dto';


@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniController {
  constructor(private readonly alumniService: AlumniService) {}

  // ========== ALUMNI ==========
  @ApiOperation({ summary: 'Create alumni record' })
  @ApiResponse({ status: 201, description: 'Create alumni record' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create an alumni record' })
  @ApiResponse({ status: 201, description: 'Alumni record created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createAlumni(
    @Body() data: CreateAlumniDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.alumniService.createAlumni({ ...data, tenant_id: tenantId });
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all alumni' })
  @ApiResponse({ status: 200, description: 'List of alumni' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAllAlumni(
    @Req() req: Request,
    @Query('graduationYear') graduationYear?: string,
    @Query('search') search?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findAllAlumni(tenantId, {
      graduationYear: graduationYear ? parseInt(graduationYear) : undefined,
      search,
    });
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get alumni by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Alumni details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Alumni not found' })
  findAlumni(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findAlumniById(id, tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an alumni record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Alumni record updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Alumni not found' })
  updateAlumni(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateAlumniDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.updateAlumni(id, tenantId, data);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an alumni record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Alumni record deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Alumni not found' })
  deleteAlumni(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.deleteAlumni(id, tenantId);
  }

  @Post('convert/:studentId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Convert a student to alumni' })
  @ApiParam({ name: 'studentId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Student converted to alumni' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  convertToAlumni(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() data: ConvertToAlumniDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.convertToAlumni(
      studentId,
      tenantId,
      data.graduationYear,
    );
  }

  // ========== EMPLOYMENT ==========
  @Post(':alumniId/employment')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Add employment record for alumni' })
  @ApiParam({ name: 'alumniId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Employment record added' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  addEmployment(
    @Param('alumniId', ParseUUIDPipe) alumniId: string,
    @Body() data: CreateEmploymentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.addEmployment(tenantId, {
      ...data,
      alumni_id: alumniId,
    } as unknown as Prisma.alumni_employmentUncheckedCreateInput); // DTO→Prisma type bridge
  }

  @Patch('employment/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an employment record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Employment record updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Employment record not found' })
  updateEmployment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateEmploymentDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.updateEmployment(id, tenantId, data);
  }

  @Delete('employment/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete an employment record' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Employment record deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Employment record not found' })
  deleteEmployment(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.deleteEmployment(id, tenantId);
  }

  // ========== CONTRIBUTIONS ==========
  @Post(':alumniId/contributions')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Add a contribution from alumni' })
  @ApiParam({ name: 'alumniId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Contribution added' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  addContribution(
    @Param('alumniId', ParseUUIDPipe) alumniId: string,
    @Body() data: CreateContributionDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.alumniService.addContribution({
      ...data,
      alumni_id: alumniId,
      tenant_id: tenantId,
    });
  }

  @Get('contributions/all')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List all contributions' })
  @ApiResponse({ status: 200, description: 'List of contributions' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findContributions(
    @Req() req: Request,
    @Query('alumniId') alumniId?: string,
    @Query('type') type?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findContributions(tenantId, {
      alumniId,
      type,
      fromDate: fromDate ? new Date(fromDate) : undefined,
      toDate: toDate ? new Date(toDate) : undefined,
    });
  }

  // ========== EVENTS ==========
  @Post('events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create an alumni event' })
  @ApiResponse({ status: 201, description: 'Event created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createEvent(
    @Body() data: CreateEventDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.alumniService.createEvent({ ...data, tenant_id: tenantId });
  }

  @Get('events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List alumni events' })
  @ApiResponse({ status: 200, description: 'List of events' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findAllEvents(@Req() req: Request, @Query('upcoming') upcoming?: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findAllEvents(tenantId, {
      upcoming: upcoming === 'true',
    });
  }

  @Get('events/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get event by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Event details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  findEvent(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findEventById(id, tenantId);
  }

  @Patch('events/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an event' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Event updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  updateEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateEventDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.updateEvent(id, tenantId, data);
  }

  @Delete('events/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an event' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Event deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  deleteEvent(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.deleteEvent(id, tenantId);
  }

  // ========== EVENT REGISTRATIONS ==========
  @Post('events/:eventId/register')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Register alumni for event' })
  @ApiParam({ name: 'eventId', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Registered for event' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  registerForEvent(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() data: RegisterForEventDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.registerForEvent(data.alumniId, eventId, tenantId);
  }

  @Post('registrations/:id/cancel')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Cancel event registration' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Registration cancelled' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Registration not found' })
  cancelRegistration(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.cancelEventRegistration(id, tenantId);
  }

  @Post('registrations/:id/attend')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Mark attendance for event registration' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Attendance marked' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Registration not found' })
  markAttendance(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.markAttendance(id, tenantId);
  }

  // ========== STATS ==========
  @Get('stats/overview')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get alumni statistics' })
  @ApiResponse({ status: 200, description: 'Alumni statistics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.getAlumniStats(tenantId);
  }
}
