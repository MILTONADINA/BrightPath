import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { EXAM_ADMIN_ROLES } from './university-exams.roles';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityExamSeatsService } from './university-exam-seats.service';
import { ReserveExamSeatDto } from './dto/university-exam-seat.dto';
import { RequiresExamCapability } from './university-exam-capability.guard';
import {
  UniversityExamSeatListView,
  UniversityExamSeatReservationView,
} from './dto/university-exam-schedule-response.dto';

/** FR-010 per-candidate seat reservations for a timetable slot. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams/timetable')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamSeatsController {
  constructor(private readonly seats: UniversityExamSeatsService) {}

  @Get(':id/seats')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({
    summary:
      'List exact seat reservations for a slot (max 100) with the allocated-count projection',
  })
  @ApiResponse({
    status: 200,
    type: UniversityExamSeatListView,
    description: 'Seats returned',
  })
  listSeats(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.seats.listSeats(universityAuthorizationContext(req), id);
  }

  @Post(':id/seats')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_SEAT_RESERVE')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Reserve one exact seat for an approved candidate' })
  @ApiResponse({
    status: 201,
    type: UniversityExamSeatReservationView,
    description: 'Seat reserved',
  })
  @ApiResponse({
    status: 409,
    description: 'Seat, candidate or slot conflicts',
  })
  reserveSeat(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReserveExamSeatDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.seats.reserveSeat(universityAuthorizationContext(req), id, dto);
  }
}
