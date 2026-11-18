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
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { ATTENDANCE_WRITE_ROLES } from './attendance-access';
import { AttendanceCorrectionService } from './attendance-correction.service';
import { CorrectAttendanceMarkDto } from './dto/attendance-correction.dto';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';

/** Appended, reasoned corrections of a committed attendance mark (BP-ATTENDANCE-CORRECT-001). */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance/commits')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard, RolesGuard)
export class AttendanceCorrectionController {
  constructor(private readonly corrections: AttendanceCorrectionService) {}

  @Post(':id/corrections')
  @Roles(...ATTENDANCE_WRITE_ROLES)
  @ApiOperation({
    summary:
      'Append a reasoned correction of one committed mark (idempotent by intent_id; never overwrites)',
  })
  @ApiResponse({
    status: 201,
    description: 'Correction appended (or replayed)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ATTENDANCE_POLICY_NOT_CONFIGURED, ATTENDANCE_CORRECTION_WINDOW_CLOSED, ATTENDANCE_CORRECTION_CONFLICT, ATTENDANCE_STATUS_NOT_ENABLED or ATTENDANCE_INTENT_CONFLICT',
  })
  correct(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CorrectAttendanceMarkDto,
  ) {
    return this.corrections.correct(
      requestActorId(req),
      requestTenantId(req),
      req.authorizedRoles ?? req.userRoles ?? [],
      id,
      dto,
    );
  }
}
