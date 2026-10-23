import { ApiForbiddenResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';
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
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AlumniService } from './alumni.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateEventDto,
  UpdateEventDto,
  RegisterForEventDto,
} from './dto/alumni.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { alumniRouteScopeArgs } from './alumni-route-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniEventsController {
  constructor(private readonly alumniService: AlumniService) {}
  @Post('events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create an alumni event' })
  createEvent(@Body() data: CreateEventDto, @Req() req: RoleScopedRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.createEvent(
      { ...data, tenant_id: tenantId },
      ...alumniRouteScopeArgs(req),
    );
  }
  @Get('events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List alumni events' })
  findAllEvents(
    @Req() req: RoleScopedRequest,
    @Query('upcoming') upcoming?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.findAllEvents(
      tenantId,
      { upcoming: upcoming === 'true' },
      ...alumniRouteScopeArgs(req),
    );
  }
  @Get('events/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get event by ID' })
  findEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.findEventById(
      id,
      tenantId,
      ...alumniRouteScopeArgs(req),
    );
  }
  @Patch('events/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update an event' })
  updateEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateEventDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.updateEvent(
      id,
      tenantId,
      data,
      ...alumniRouteScopeArgs(req),
    );
  }
  @Delete('events/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an event' })
  deleteEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.deleteEvent(
      id,
      tenantId,
      ...alumniRouteScopeArgs(req),
    );
  }
  @Post('events/:eventId/register')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Register alumni for event' })
  registerForEvent(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() data: RegisterForEventDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.registerForEvent(
      data.alumniId,
      eventId,
      tenantId,
      ...alumniRouteScopeArgs(req),
    );
  }
  @Post('registrations/:id/cancel')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Cancel event registration' })
  cancelRegistration(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.cancelEventRegistration(
      id,
      tenantId,
      ...alumniRouteScopeArgs(req),
    );
  }

  @Post('registrations/:id/attend')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Mark attendance for event registration' })
  markAttendance(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.alumniService.markAttendance(
      id,
      tenantId,
      ...alumniRouteScopeArgs(req),
    );
  }
}
