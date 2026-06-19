import {
  Body,
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
import {
  CreateEventReminderDto,
  UpdateEventAttendeeDto,
} from './dto/misc-events.dto';

@ApiTags('Events')
@ApiBearerAuth('supabase-jwt')
@Controller('events')
@UseGuards(SupabaseGuard, RolesGuard)
export class MiscEventsController {
  constructor(private readonly service: MiscEventsService) {}

  @Patch('attendees/:attendeeId')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.DEPUTY_PRINCIPAL,
  )
  @ApiOperation({ summary: 'Update an event attendee (attendance / RSVP)' })
  @ApiParam({ name: 'attendeeId', format: 'uuid' })
  updateAttendee(
    @Param('attendeeId', ParseUUIDPipe) attendeeId: string,
    @Body() dto: UpdateEventAttendeeDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.updateAttendee(user.sub, attendeeId, dto);
  }

  @Post(':eventId/reminders')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.DEPUTY_PRINCIPAL,
  )
  @ApiOperation({ summary: 'Create a reminder for a calendar event' })
  @ApiParam({ name: 'eventId', format: 'uuid' })
  createReminder(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() dto: CreateEventReminderDto,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.createReminder(user.sub, eventId, dto);
  }

  @Delete('reminders/:reminderId')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.DEPUTY_PRINCIPAL,
  )
  @ApiOperation({ summary: 'Delete a calendar event reminder' })
  @ApiParam({ name: 'reminderId', format: 'uuid' })
  deleteReminder(
    @Param('reminderId', ParseUUIDPipe) reminderId: string,
    @CurrentUser() user: { sub: string },
  ) {
    return this.service.deleteReminder(user.sub, reminderId);
  }
}
