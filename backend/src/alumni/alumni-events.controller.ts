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
import { AlumniService } from './alumni.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateEventDto,
  UpdateEventDto,
  RegisterForEventDto,
} from './dto/alumni.dto';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniEventsController {
  constructor(private readonly alumniService: AlumniService) {}

  // ========== EVENTS ==========
  @Post('events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create an alumni event' })
  @ApiResponse({ status: 201, description: 'Event created' })
  createEvent(@Body() data: CreateEventDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.alumniService.createEvent({ ...data, tenant_id: tenantId });
  }

  @Get('events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List alumni events' })
  @ApiResponse({ status: 200, description: 'List of events' })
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
  findEvent(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.findEventById(id, tenantId);
  }

  @Patch('events/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an event' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Event updated' })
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
  registerForEvent(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() data: RegisterForEventDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.registerForEvent(
      data.alumniId,
      eventId,
      tenantId,
    );
  }

  @Post('registrations/:id/cancel')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Cancel event registration' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Registration cancelled' })
  cancelRegistration(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.cancelEventRegistration(id, tenantId);
  }

  @Post('registrations/:id/attend')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Mark attendance for event registration' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Attendance marked' })
  markAttendance(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.alumniService.markAttendance(id, tenantId);
  }
}
