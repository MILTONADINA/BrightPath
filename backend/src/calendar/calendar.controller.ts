import {
  Controller,
  Post,
  Put,
  Delete,
  Param,
  Body,
  UseGuards,
  UnauthorizedException,
  ParseUUIDPipe,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { CalendarService, CalendarEvent } from './calendar.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCalendarEventDto,
  UpdateCalendarEventDto,
} from './dto/calendar.dto';
import { resolveTenantCalendarDateInput } from '../common/tenant-timezone.util';
import { CALENDAR_EVENT_WRITE_ROLES } from './calendar-event-policy.roles';

@ApiTags('Calendar')
@ApiBearerAuth('supabase-jwt')
@Controller('calendar')
@UseGuards(SupabaseGuard, RolesGuard)
export class CalendarController {
  constructor(
    private readonly calendarService: CalendarService,
    private readonly prisma: PrismaService,
  ) {}

  private async getTenantId(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new UnauthorizedException('User not associated with a tenant');
    }
    return profile.tenant_id;
  }

  // ============ EVENTS ============

  @Post('events')
  @Roles(...CALENDAR_EVENT_WRITE_ROLES)
  @ApiOperation({ summary: 'Create a calendar event' })
  @ApiResponse({ status: 201, description: 'Event created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async createEvent(
    @Body() dto: CreateCalendarEventDto,
    @CurrentUser() user: { sub: string },
  ) {
    const tenantId = await this.getTenantId(user.sub);
    const [startDate, endDate] = await Promise.all([
      resolveTenantCalendarDateInput(this.prisma, tenantId, dto.startDate),
      resolveTenantCalendarDateInput(this.prisma, tenantId, dto.endDate),
    ]);
    return this.calendarService.createEvent(
      {
        title: dto.title,
        description: dto.description,
        startDate,
        endDate,
        type: dto.type || 'event',
        location: dto.location,
        allDay: dto.allDay,
        meetingPlatform: dto.meetingPlatform,
        syncToCalendar: dto.syncToCalendar,
        reminderEnabled: dto.reminderEnabled,
        reminderHoursBefore: dto.reminderHoursBefore,
        tenantId,
        metadata: {
          ...dto.metadata,
          created_by: user.sub,
        },
      },
      user.sub,
    );
  }

  @Put('events/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Update a calendar event' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Event updated' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async updateEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCalendarEventDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = await this.getTenantId(req.user.sub);
    const [startDate, endDate] = await Promise.all([
      dto.startDate
        ? resolveTenantCalendarDateInput(this.prisma, tenantId, dto.startDate)
        : undefined,
      dto.endDate
        ? resolveTenantCalendarDateInput(this.prisma, tenantId, dto.endDate)
        : undefined,
    ]);
    return this.calendarService.updateEvent(
      id,
      tenantId,
      {
        ...(dto as Partial<Omit<CalendarEvent, 'id' | 'tenantId'>>),
        startDate,
        endDate,
      },
      {
        userId: req.user.sub,
        roles: req.authorizedRoles ?? req.userRoles ?? [],
        organizationScope: req.organizationScope ?? {
          tenantWide: false,
          organizationIds: [],
        },
      },
    );
  }

  @Delete('events/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete a calendar event' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Event deleted' })
  async deleteEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = await this.getTenantId(req.user.sub);
    await this.calendarService.deleteEvent(
      id,
      tenantId,
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
    );
    return { success: true };
  }
}
