import { replayDuty } from './tertiary-replay.helper';
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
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
import { Throttle } from '@nestjs/throttler';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { rolesForTertiaryCapability } from '../common/capabilities/tertiary-admission-progression.capabilities';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';
import {
  TertiaryClearanceDto,
  TertiaryClearanceRestrictionDto,
  TertiaryProgressionDecisionDto,
} from './dto/tertiary-progression.dto';
import { TertiaryClearanceService } from './tertiary-clearance.service';
import { TertiaryProgressionService } from './tertiary-progression.service';
import {
  TertiaryClearanceView,
  TertiaryProgressionDecisionView,
} from './dto/tertiary-progression-response.dto';

/** Standing, probation, discontinuation (separate authority) and clearance records. */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary')
@UseGuards(SupabaseGuard)
export class TertiaryProgressionController {
  constructor(
    private readonly progression: TertiaryProgressionService,
    private readonly clearances: TertiaryClearanceService,
  ) {}

  @Post('progression-decisions')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(StoredSchoolCapabilityGuard)
  @StoredSchoolCapability('tertiary.progression.decide')
  @replayDuty('tertiary.progression.decide')
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Record a standing or probation decision under the approved rule version',
  })
  @ApiCreatedResponse({
    type: TertiaryProgressionDecisionView,
    description: 'Decision recorded (or replayed)',
  })
  @ApiResponse({
    status: 409,
    description:
      'TERTIARY.POLICY.MISSING (no approved rule) or TERTIARY.STATE.CONFLICT',
  })
  decide(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryProgressionDecisionDto,
  ) {
    return this.progression.decide(tertiaryActor(req), dto, [
      'STANDING',
      'PROBATION',
    ]);
  }

  @Post('progression-decisions/discontinuations')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(StoredSchoolCapabilityGuard)
  @StoredSchoolCapability('tertiary.progression.discontinue')
  @replayDuty('tertiary.progression.discontinue')
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary: 'Record a discontinuation decision (its own authority)',
  })
  @ApiCreatedResponse({
    type: TertiaryProgressionDecisionView,
    description: 'Decision recorded (or replayed)',
  })
  discontinue(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryProgressionDecisionDto,
  ) {
    return this.progression.decide(tertiaryActor(req), dto, [
      'DISCONTINUATION',
    ]);
  }

  @Post('clearances')
  @UseGuards(RolesGuard)
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.clearance.record'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Record or clear an administrative obligation (never touches academic results)',
  })
  @ApiCreatedResponse({
    type: TertiaryClearanceView,
    description: 'Clearance record appended (or replayed)',
  })
  clearance(@Req() req: RoleScopedRequest, @Body() dto: TertiaryClearanceDto) {
    return this.clearances.record(tertiaryActor(req), dto);
  }

  @Post('clearances/restrictions')
  @UseGuards(RolesGuard)
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.clearance.restrict'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Restrict access for an obligation: needs the exact policy, notice and appeal',
  })
  @ApiCreatedResponse({
    type: TertiaryClearanceView,
    description: 'Restriction appended (or replayed)',
  })
  restrict(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryClearanceRestrictionDto,
  ) {
    return this.clearances.restrict(tertiaryActor(req), dto);
  }
}
