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
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  CreateCalendarEventDto,
  UpdateCalendarEventDto,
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

  @Post('events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Create a calendar event' })
  @ApiResponse({ status: 201, description: 'Event created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  async createEvent(
    @Body() dto: CreateCalendarEventDto,
    @CurrentUser() user: { sub: string },
  ) {
    const tenantId = await this.getTenantId(user.sub);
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
        created_by: user.sub,
      },
    });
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
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = await this.getTenantId(req.user.sub);
    // Mirror createEvent: the DTO declares startDate/endDate as @IsDateString
    // (strings), so coerce them to real Date objects before delegating. The
    // service's assertDateOrder calls .getTime() on these — passing raw strings
    // surfaces an uncaught 500 when a TEACHER/HOD/ADMIN reschedules an event.
    return this.calendarService.updateEvent(
      id,
      tenantId,
      {
        ...(dto as Partial<Omit<CalendarEvent, 'id' | 'tenantId'>>),
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
      },
      {
        userId: req.user.sub,
        roles: req.authorizedRoles ?? req.userRoles ?? [],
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
    @CurrentUser() user: { sub: string },
  ) {
    const tenantId = await this.getTenantId(user.sub);
    await this.calendarService.deleteEvent(id, tenantId);
    return { success: true };
  }
}
