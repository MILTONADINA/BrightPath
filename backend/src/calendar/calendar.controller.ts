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
  Request,
} from '@nestjs/common';
import { Response } from 'express';
import { CalendarService, CalendarEvent } from './calendar.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { AuthenticatedRequest } from '../types/express';

@Controller('calendar')
@UseGuards(SupabaseGuard)
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Post('events')
  async createEvent(
    @Body() event: Omit<CalendarEvent, 'id'>,
    @Request() req: AuthenticatedRequest,
  ) {
    // Add user ID from auth token
    const eventWithUser = {
      ...event,
      metadata: {
        ...event.metadata,
        created_by: req.user?.sub || event.metadata?.created_by,
      },
    };
    return this.calendarService.createEvent(eventWithUser);
  }

  @Get('events')
  async getEvents(
    @Query('tenantId') tenantId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('type') type?: CalendarEvent['type'],
    @Query('userId') userId?: string,
  ) {
    // Default to current month if no dates provided
    const start = startDate ? new Date(startDate) : new Date();
    const end = endDate ? new Date(endDate) : new Date();
    
    // If no dates, set to current month range
    if (!startDate && !endDate) {
      start.setDate(1);
      end.setMonth(end.getMonth() + 1);
      end.setDate(0);
    }

    return this.calendarService.getEvents(
      tenantId,
      start,
      end,
      { type, userId },
    );
  }

  @Get('events/upcoming')
  async getUpcomingEvents(
    @Query('tenantId') tenantId: string,
    @Query('userId') userId?: string,
    @Query('limit') limit?: number,
  ) {
    return this.calendarService.getUpcomingEvents(
      tenantId,
      userId,
      limit ? parseInt(limit.toString()) : undefined,
    );
  }

  @Put('events/:id')
  async updateEvent(
    @Param('id') id: string,
    @Body() updates: Partial<CalendarEvent>,
  ) {
    return this.calendarService.updateEvent(id, updates);
  }

  @Delete('events/:id')
  async deleteEvent(@Param('id') id: string) {
    await this.calendarService.deleteEvent(id);
    return { success: true };
  }

  @Get('export/ical')
  async exportToICal(
    @Query('tenantId') tenantId: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Res() res: Response,
  ) {
    const events = await this.calendarService.getEvents(
      tenantId,
      new Date(startDate),
      new Date(endDate),
    );

    const ical = await this.calendarService.exportToICal(events);

    res.setHeader('Content-Type', 'text/calendar');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=calendar-${Date.now()}.ics`,
    );

    res.send(ical);
  }

  @Post('academic-year')
  async createAcademicYearCalendar(@Body() academicYear: any) {
    return this.calendarService.createAcademicYearCalendar(
      academicYear.tenantId,
      academicYear,
    );
  }

  @Post('conflicts/check')
  async checkConflicts(
    @Body()
    body: {
      tenantId: string;
      startDate: string;
      endDate: string;
      attendees: string[];
    },
  ) {
    return this.calendarService.checkConflicts(
      body.tenantId,
      new Date(body.startDate),
      new Date(body.endDate),
      body.attendees,
    );
  }
}
