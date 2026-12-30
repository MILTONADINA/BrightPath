import {
  Body,
  Controller,
  Get,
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
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityExamAccommodationService } from './university-exam-accommodation.service';
import { RecordAccommodationDecisionDto } from './dto/university-exam-accommodation.dto';
import { EXAM_ADMIN_ROLES } from './university-exams.roles';
import { RequiresExamCapability } from './university-exam-capability.guard';
import {
  UniversityExamAccommodationDecisionView,
  UniversityExamAccommodationProjectionView,
} from './dto/university-exam-registration-response.dto';

/**
 * FR-019 accommodation decisions. Recording is limited to the separately
 * authorised roles below (not the ordinary exam office). The timetable
 * projection is operational only and is read by scheduling staff.
 */
const ACCOMMODATION_DECISION_ROLES = [
  UserRole.VICE_CHANCELLOR,
  UserRole.DEAN,
] as const;

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamAccommodationController {
  constructor(
    private readonly accommodations: UniversityExamAccommodationService,
  ) {}

  @Post('registrations/:id/accommodation-decisions')
  @Roles(...ACCOMMODATION_DECISION_ROLES)
  @RequiresExamCapability('EXAM_ACCOMMODATION_DECIDE')
  @ApiOperation({
    summary: 'Record an operational accommodation decision (FR-019)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamAccommodationDecisionView,
    description: 'Decision version recorded',
  })
  recordDecision(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordAccommodationDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.accommodations.recordDecision(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @Get('timetable/:id/accommodations')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({
    summary:
      'Operational accommodation projection for a timetable slot (FR-019)',
  })
  @ApiResponse({
    status: 200,
    type: [UniversityExamAccommodationProjectionView],
    description: 'Operational projection rows',
  })
  projectForTimetable(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.accommodations.projectForTimetable(
      universityAuthorizationContext(req),
      id,
    );
  }
}
