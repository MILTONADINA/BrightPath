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
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateAcademicYearCalendarDto,
  CheckConflictsDto,
  ExportCalendarQueryDto,
} from './dto/calendar.dto';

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

  // ============ EXPORT ============

  @Get('export/ical')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PARENT,
    UserRole.STUDENT,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Export calendar events as iCal (.ics) file' })
  @ApiResponse({ status: 200, description: 'iCal file download' })
  async exportToICal(
    @CurrentUser() user: { sub: string },
    @Query() query: ExportCalendarQueryDto,
    @Res() res: Response,
  ) {
    const tenantId = await this.getTenantId(user.sub);
    const events = await this.calendarService.getEvents(
      tenantId,
      new Date(query.startDate),
      new Date(query.endDate),
    );
    const ical = await this.calendarService.exportToICal(events);
    res.setHeader('Content-Type', 'text/calendar');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=calendar-${Date.now()}.ics`,
    );
    res.send(ical);
  }

  // ============ ACADEMIC YEAR ============

  @Post('academic-year')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create academic year calendar with terms' })
  @ApiResponse({
    status: 201,
    description: 'Academic year calendar created with term events',
  })
  async createAcademicYearCalendar(
    @Body() dto: CreateAcademicYearCalendarDto,
    @CurrentUser() user: { sub: string },
  ) {
    const tenantId = await this.getTenantId(user.sub);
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
    @CurrentUser() user: { sub: string },
  ) {
    const tenantId = await this.getTenantId(user.sub);
    return this.calendarService.checkConflicts(
      tenantId,
      new Date(dto.startDate),
      new Date(dto.endDate),
      dto.attendees,
    );
  }
}
