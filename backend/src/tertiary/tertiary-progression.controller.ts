import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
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

/** Standing, probation, discontinuation (separate authority) and clearance records. */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryProgressionController {
  constructor(
    private readonly progression: TertiaryProgressionService,
    private readonly clearances: TertiaryClearanceService,
  ) {}

  @Post('progression-decisions')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.progression.decide'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Record a standing or probation decision under the approved rule version',
  })
  @ApiCreatedResponse({ description: 'Decision recorded (or replayed)' })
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
  @Roles(...rolesForTertiaryCapability('tertiary.progression.discontinue'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary: 'Record a discontinuation decision (its own authority)',
  })
  @ApiCreatedResponse({ description: 'Decision recorded (or replayed)' })
  discontinue(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryProgressionDecisionDto,
  ) {
    return this.progression.decide(tertiaryActor(req), dto, [
      'DISCONTINUATION',
    ]);
  }

  @Post('clearances')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.clearance.record'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Record or clear an administrative obligation (never touches academic results)',
  })
  @ApiCreatedResponse({
    description: 'Clearance record appended (or replayed)',
  })
  clearance(@Req() req: RoleScopedRequest, @Body() dto: TertiaryClearanceDto) {
    return this.clearances.record(tertiaryActor(req), dto);
  }

  @Post('clearances/restrictions')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.clearance.restrict'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Restrict access for an obligation: needs the exact policy, notice and appeal',
  })
  @ApiCreatedResponse({ description: 'Restriction appended (or replayed)' })
  restrict(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryClearanceRestrictionDto,
  ) {
    return this.clearances.restrict(tertiaryActor(req), dto);
  }
}
