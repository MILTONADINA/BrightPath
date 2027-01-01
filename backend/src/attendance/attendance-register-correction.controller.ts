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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';
import { requestTenantId } from '../common/request-identity';
import {
  ATTENDANCE_APPROVER_ROLES,
  capturePrincipal,
} from './attendance-access';
import { CorrectorReplay } from './attendance-correction-replay.helper';
import { AttendanceRegisterCorrectionService } from './attendance-register-correction.service';
import {
  CorrectRegisterMarkDto,
  RegisterCorrectionViewDto,
  RegisterReopeningViewDto,
  ReopenRegisterDto,
} from './dto/attendance-register-correction.dto';

/** Online-only changes to a register that is no longer a draft. */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance/records')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard)
export class AttendanceRegisterCorrectionController {
  constructor(
    private readonly corrections: AttendanceRegisterCorrectionService,
  ) {}

  @Post(':id/corrections')
  @UseGuards(SchoolCapabilityGuard)
  @SchoolCapability('BP-ATTENDANCE-CORRECT-001')
  @CorrectorReplay('attendance_entry_corrections')
  @ApiOperation({
    summary:
      'Append a reasoned correction of one mark of a submitted or completed register (idempotent by intent_id; never overwrites)',
  })
  @ApiCreatedResponse({
    type: RegisterCorrectionViewDto,
    description: 'Correction appended (or replayed)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ATTENDANCE_CORRECTION_CONFLICT (details.register_status, or details.current_version_no and current_status), ATTENDANCE_POLICY_NOT_CONFIGURED, ATTENDANCE_CORRECTION_WINDOW_CLOSED or ATTENDANCE_INTENT_CONFLICT',
  })
  correct(
    @Req() req: AuthenticatedRequest & SchoolCapabilityRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CorrectRegisterMarkDto,
  ) {
    return this.corrections.correct(
      capturePrincipal(req),
      requestTenantId(req),
      req.schoolCapabilityGrants ?? [],
      id,
      dto,
      req.user?.sessionId ?? null,
    );
  }

  // The school grant decides; the approver roles (INV-AUTHZ-037) narrow it.
  @Post(':id/reopen')
  @UseGuards(SchoolCapabilityGuard, RolesGuard)
  @SchoolCapability('BP-ATTENDANCE-POLICY-001')
  @Roles(...ATTENDANCE_APPROVER_ROLES)
  @ApiOperation({
    summary:
      'Return an approved register to submitted, with a reason (idempotent by intent_id)',
  })
  @ApiCreatedResponse({
    type: RegisterReopeningViewDto,
    description: 'Register reopened (or replayed)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ATTENDANCE_CORRECTION_CONFLICT (details.register_status) or ATTENDANCE_INTENT_CONFLICT',
  })
  reopen(
    @Req() req: RoleScopedRequest & SchoolCapabilityRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReopenRegisterDto,
  ) {
    return this.corrections.reopen(
      capturePrincipal(req),
      requestTenantId(req),
      req.schoolCapabilityGrants ?? [],
      req.userRoles,
      id,
      dto,
    );
  }
}
