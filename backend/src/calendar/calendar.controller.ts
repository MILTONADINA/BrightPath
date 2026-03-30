import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Query,
  Body,
  Res,
  UseGuards,
  UnauthorizedException,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Response } from 'express';
import { CalendarService, CalendarEvent } from './calendar.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCalendarEventDto,
  UpdateCalendarEventDto,
  CalendarEventsQueryDto,
  UpcomingEventsQueryDto,
  CreateAcademicYearCalendarDto,
  CheckConflictsDto,
  ExportCalendarQueryDto,
} from './dto/calendar.dto';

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

  @ApiOperation({ summary: 'Create calendar event' })
  @ApiResponse({ status: 201, description: 'Create calendar event' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post('events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Create a calendar event' })
  @ApiResponse({ status: 201, description: 'Event created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async createEvent(
    @Body() dto: CreateCalendarEventDto,
    @CurrentUser() user: { id: string; sub?: string },
  ) {
    const tenantId = await this.getTenantId(user.id);
    return this.calendarService.createEvent({
      title: dto.title,
      description: dto.description,
      startDate: new Date(dto.startDate),
      endDate: new Date(dto.endDate),
      type: dto.type || 'event',
      location: dto.location,
      tenantId,
      metadata: {
        ...dto.metadata,
        created_by: user.sub || user.id,
      },
    });
  }

  @Get('events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD, UserRole.PARENT, UserRole.STUDENT, UserRole.FINANCE, UserRole.EXAM_OFFICER, UserRole.OWNER)
  @ApiOperation({ summary: 'List calendar events with optional date range and type filter' })
  @ApiResponse({ status: 200, description: 'Event list' })
  async getEvents(
    @CurrentUser() user: { id: string },
    @Query() query: CalendarEventsQueryDto,
  ) {
    const tenantId = await this.getTenantId(user.id);

    const start = query.startDate ? new Date(query.startDate) : new Date();
    const end = query.endDate ? new Date(query.endDate) : new Date();

    if (!query.startDate && !query.endDate) {
      start.setDate(1);
      end.setMonth(end.getMonth() + 1);
      end.setDate(0);
    }

    return this.calendarService.getEvents(tenantId, start, end, {
      type: query.type as CalendarEvent['type'],
      userId: user.id,
    });
  }

  @Get('events/upcoming')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD, UserRole.PARENT, UserRole.STUDENT, UserRole.FINANCE, UserRole.EXAM_OFFICER, UserRole.OWNER)
  @ApiOperation({ summary: 'Get upcoming events' })
  @ApiResponse({ status: 200, description: 'List of upcoming events' })
  async getUpcomingEvents(
    @CurrentUser() user: { id: string },
    @Query() query: UpcomingEventsQueryDto,
  ) {
    const tenantId = await this.getTenantId(user.id);
    return this.calendarService.getUpcomingEvents(tenantId, user.id, query.limit);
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
    @CurrentUser() user: { id: string },
  ) {
    const tenantId = await this.getTenantId(user.id);
    return this.calendarService.updateEvent(id, tenantId, dto as Partial<Omit<CalendarEvent, 'id' | 'tenantId'>>);
  }

  @Delete('events/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete a calendar event' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Event deleted' })
  async deleteEvent(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { id: string },
  ) {
    const tenantId = await this.getTenantId(user.id);
    await this.calendarService.deleteEvent(id, tenantId);
    return { success: true };
  }

  // ============ EXPORT ============

  @Get('export/ical')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD, UserRole.PARENT, UserRole.STUDENT, UserRole.OWNER)
  @ApiOperation({ summary: 'Export calendar events as iCal (.ics) file' })
  @ApiResponse({ status: 200, description: 'iCal file download' })
  async exportToICal(
    @CurrentUser() user: { id: string },
    @Query() query: ExportCalendarQueryDto,
    @Res() res: Response,
  ) {
    const tenantId = await this.getTenantId(user.id);
    const events = await this.calendarService.getEvents(
      tenantId,
      new Date(query.startDate),
      new Date(query.endDate),
    );
    const ical = await this.calendarService.exportToICal(events);
    res.setHeader('Content-Type', 'text/calendar');
    res.setHeader('Content-Disposition', `attachment; filename=calendar-${Date.now()}.ics`);
    res.send(ical);
  }

  // ============ ACADEMIC YEAR ============

  @Post('academic-year')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create academic year calendar with terms' })
  @ApiResponse({ status: 201, description: 'Academic year calendar created with term events' })
  async createAcademicYearCalendar(
    @Body() dto: CreateAcademicYearCalendarDto,
    @CurrentUser() user: { id: string },
  ) {
    const tenantId = await this.getTenantId(user.id);
    return this.calendarService.createAcademicYearCalendar(tenantId, {
      name: dto.name,
      startDate: new Date(dto.startDate),
      endDate: new Date(dto.endDate),
      terms: (dto.terms || []).map((t) => ({
        name: t.name,
        startDate: new Date(t.startDate),
        endDate: new Date(t.endDate),
      })),
      holidays: [],
    });
  }

  // ============ CONFLICTS ============

  @Post('conflicts/check')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Check for scheduling conflicts for given attendees and time range' })
  @ApiResponse({ status: 200, description: 'Conflict check results' })
  async checkConflicts(
    @Body() dto: CheckConflictsDto,
    @CurrentUser() user: { id: string },
  ) {
    const tenantId = await this.getTenantId(user.id);
    return this.calendarService.checkConflicts(
      tenantId,
      new Date(dto.startDate),
      new Date(dto.endDate),
      dto.attendees,
    );
  }
}
