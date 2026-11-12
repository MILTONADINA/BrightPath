import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  Res,
  UseGuards,
  UnauthorizedException,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Response } from 'express';
import { CalendarService } from './calendar.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateAcademicYearCalendarDto,
  CheckConflictsDto,
  ExportCalendarQueryDto,
} from './dto/calendar.dto';
import {
  resolveAcademicCalendarDates,
  resolveCalendarDateRange,
} from './calendar-tools-date-input.helper';
import { CALENDAR_EVENT_EXPORT_ROLES } from './calendar-event-policy.roles';
import { setDownloadHeaders } from '../common/security-content/download-headers.helper';

@ApiTags('Calendar')
@ApiBearerAuth('supabase-jwt')
@Controller('calendar')
@UseGuards(SupabaseGuard, RolesGuard)
export class CalendarToolsController {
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

  @Get('export/ical')
  @Roles(...CALENDAR_EVENT_EXPORT_ROLES)
  @ApiOperation({ summary: 'Export calendar events as iCal (.ics) file' })
  @ApiResponse({ status: 200, description: 'iCal file download' })
  async exportToICal(
    @CurrentUser() user: { sub: string },
    @Query() query: ExportCalendarQueryDto,
    @Res() res: Response,
  ) {
    const tenantId = await this.getTenantId(user.sub);
    const [startDate, endDate] = await resolveCalendarDateRange(
      this.prisma,
      tenantId,
      query.startDate,
      query.endDate,
    );
    const events = await this.calendarService.getEvents(
      tenantId,
      startDate,
      endDate,
      { userId: user.sub, capabilityRoles: CALENDAR_EVENT_EXPORT_ROLES },
    );
    const ical = await this.calendarService.exportToICal(events);
    setDownloadHeaders(res, {
      contentType: 'text/calendar',
      filename: `calendar-${Date.now()}.ics`,
    });
    res.send(ical);
  }

  @Post('academic-year')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create academic year calendar with terms' })
  @ApiResponse({
    status: 201,
    description: 'Academic year calendar created with term events',
  })
  async createAcademicYearCalendar(
    @Body() dto: CreateAcademicYearCalendarDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = await this.getTenantId(req.user.sub);
    const dates = await resolveAcademicCalendarDates(
      this.prisma,
      tenantId,
      dto,
    );
    return this.calendarService.createAcademicYearCalendar(
      tenantId,
      {
        name: dto.name,
        ...dates,
        holidays: [],
      },
      req.user.sub,
    );
  }

  // ============ CONFLICTS ============

  @Post('conflicts/check')
  // SG-29/BDB-13: read-style POST (payload-carrying query) — 200, not 201.
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({
    summary:
      'Check for scheduling conflicts for given attendees and time range',
  })
  @ApiResponse({ status: 200, description: 'Conflict check results' })
  async checkConflicts(
    @Body() dto: CheckConflictsDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = await this.getTenantId(req.user.sub);
    const [startDate, endDate] = await resolveCalendarDateRange(
      this.prisma,
      tenantId,
      dto.startDate,
      dto.endDate,
    );
    return this.calendarService.checkConflicts(
      tenantId,
      startDate,
      endDate,
      dto.attendees,
      req.user.sub,
      [UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD],
    );
  }
}
