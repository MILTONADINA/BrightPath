import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  UnauthorizedException,
  NotFoundException,
  ParseUUIDPipe,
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
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  CalendarEventsQueryDto,
  UpcomingEventsQueryDto,
} from './dto/calendar.dto';
import { resolveCalendarEventWindow } from './calendar-event-window.helper';

@ApiTags('Calendar')
@ApiBearerAuth('supabase-jwt')
@Controller('calendar')
@UseGuards(SupabaseGuard, RolesGuard)
export class CalendarEventsReadController {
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

  @Get('events')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({
    summary: 'List calendar events with optional date range and type filter',
  })
  @ApiResponse({ status: 200, description: 'Event list' })
  async getEvents(
    @CurrentUser() user: { sub: string },
    @Query() query: CalendarEventsQueryDto,
  ) {
    const tenantId = await this.getTenantId(user.sub);

    // R120-26 / INV-TIME-001: the window used to be built by mutating the
    // SERVER instant (`new Date(); start.setDate(1)`), which kept today's
    // time-of-day and so excluded every @db.Date event dated the 1st of the
    // month. The helper derives tenant-local calendar-day bounds instead.
    const { start, end } = await resolveCalendarEventWindow(
      this.prisma,
      tenantId,
      query,
    );

    return this.calendarService.getEvents(tenantId, start, end, {
      type: query.type as CalendarEvent['type'],
      userId: user.sub,
    });
  }

  @Get('events/upcoming')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get upcoming events' })
  @ApiResponse({ status: 200, description: 'List of upcoming events' })
  async getUpcomingEvents(
    @CurrentUser() user: { sub: string },
    @Query() query: UpcomingEventsQueryDto,
  ) {
    const tenantId = await this.getTenantId(user.sub);
    return this.calendarService.getUpcomingEvents(
      tenantId,
      user.sub,
      query.limit,
    );
  }

  @Get('events/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.FINANCE,
    UserRole.EXAM_OFFICER,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get a single calendar event by id' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'The event' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async getEventById(
    @CurrentUser() user: { sub: string },
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = await this.getTenantId(user.sub);
    const event = await this.calendarService.getEventById(id, tenantId);
    if (!event) {
      throw new NotFoundException('Event not found');
    }
    return event;
  }
}
