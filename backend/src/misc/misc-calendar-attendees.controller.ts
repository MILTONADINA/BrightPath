import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { MiscEventsService } from './misc-events.service';
import { AddEventAttendeesDto } from './dto/misc-events.dto';
import { ListEventAttendeesQueryDto } from './dto/list-event-attendees-query.dto';

@ApiTags('Calendar')
@ApiBearerAuth('supabase-jwt')
@Controller('calendar/events')
@UseGuards(SupabaseGuard, RolesGuard)
export class MiscCalendarAttendeesController {
  constructor(private readonly service: MiscEventsService) {}

  @Get(':eventId/attendees')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.DEPUTY_PRINCIPAL,
  )
  @ApiOperation({ summary: 'List attendees for a calendar event' })
  @ApiParam({ name: 'eventId', format: 'uuid' })
  listAttendees(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @CurrentUser() user: { sub: string },
    @Query() query: ListEventAttendeesQueryDto,
  ) {
    return this.service.listAttendees(user.sub, eventId, query);
  }

  @Post(':eventId/attendees')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.DEPUTY_PRINCIPAL,
  )
  @ApiOperation({ summary: 'Add attendees to a calendar event' })
  @ApiParam({ name: 'eventId', format: 'uuid' })
  addAttendees(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() dto: AddEventAttendeesDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.addAttendees(user.sub, eventId, dto);
  }
}
