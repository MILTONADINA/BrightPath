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
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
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
import { legacyRouteDisabled } from './alumni-onboarding-events-contribution.helper';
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
  @ApiOperation({ summary: 'Disabled (FR-008): replaced by versioned event publication' })
  @ApiResponse({ status: 404, description: 'RELEASE.OPERATION.DISABLED' })
  createEvent(@Body() _data: CreateEventDto): never {
    throw legacyRouteDisabled();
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
  @ApiOperation({ summary: 'Disabled (FR-008): a published version is superseded, never edited' })
  @ApiResponse({ status: 404, description: 'RELEASE.OPERATION.DISABLED' })
  updateEvent(
    @Param('id', ParseUUIDPipe) _id: string,
    @Body() _data: UpdateEventDto,
  ): never {
    throw legacyRouteDisabled();
  }
  @Delete('events/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Disabled (FR-008): a published version is superseded, never deleted' })
  @ApiResponse({ status: 404, description: 'RELEASE.OPERATION.DISABLED' })
  deleteEvent(@Param('id', ParseUUIDPipe) _id: string): never {
    throw legacyRouteDisabled();
  }
  // O-48-6: no BPB-ALUMNI-EVENT-MODEL reservation contract exists to delegate
  // to, so registration and cancellation answer the disabled response.
  @Post('events/:eventId/register')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Disabled (FR-008): awaits the event reservation contract' })
  @ApiResponse({ status: 404, description: 'RELEASE.OPERATION.DISABLED' })
  registerForEvent(
    @Param('eventId', ParseUUIDPipe) _eventId: string,
    @Body() _data: RegisterForEventDto,
  ): never {
    throw legacyRouteDisabled();
  }
  @Post('registrations/:id/cancel')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Disabled (FR-008): awaits the event reservation contract' })
  @ApiResponse({ status: 404, description: 'RELEASE.OPERATION.DISABLED' })
  cancelRegistration(@Param('id', ParseUUIDPipe) _id: string): never {
    throw legacyRouteDisabled();
  }

  @Post('registrations/:id/attend')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary: 'Disabled (FR-011): use check-ins and attendance-decisions',
  })
  @ApiResponse({ status: 404, description: 'RELEASE.OPERATION.DISABLED' })
  markAttendance(@Param('id', ParseUUIDPipe) _id: string): never {
    throw legacyRouteDisabled();
  }
}
