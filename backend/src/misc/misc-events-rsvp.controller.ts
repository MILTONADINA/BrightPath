import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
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
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { MiscEventsRsvpService } from './misc-events-rsvp.service';
import { RsvpEventDto } from './dto/misc-events.dto';

@ApiTags('Events')
@ApiBearerAuth('supabase-jwt')
@Controller('events')
@UseGuards(SupabaseGuard, RolesGuard)
export class MiscEventsRsvpController {
  constructor(private readonly service: MiscEventsRsvpService) {}

  @Post(':eventId/rsvp')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_PRINCIPAL,
    UserRole.HOD,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  @ApiOperation({ summary: "Set the caller's own RSVP status for an event" })
  @ApiParam({ name: 'eventId', format: 'uuid' })
  rsvp(
    @Param('eventId', ParseUUIDPipe) eventId: string,
    @Body() dto: RsvpEventDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.rsvp(req.user.sub, eventId, dto);
  }
}
