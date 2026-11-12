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
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  RegistrationTransitionDto,
  TertiaryRegistrationLateTransitionDto,
  TertiaryRegistrationTransitionResultDto as Result,
} from './dto/tertiary-registration-transition.dto';
import { UniversityRegistrationTransitionService } from './university-registration-transition.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';

const TRANSITION_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * TertiaryRegistrationTransitionController — FR-009 / BP-BLUEPRINT-0508-001.
 * Each transition is its own route and its own idempotent, versioned intent.
 * Learner-facing transitions are out of scope (LB-08).
 */
@ApiTags('Tertiary Registration')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryRegistrationTransitionController {
  constructor(
    private readonly service: UniversityRegistrationTransitionService,
  ) {}

  @Post('registrations/drop')
  @Roles(...TRANSITION_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Drop a held seat as one idempotent, versioned transition; the seat history is kept. After the deadline it needs an approved late permission under a published override policy (FR-012, FR-009)',
  })
  @ApiOkResponse({ type: Result, description: 'Drop applied/replayed' })
  @ApiResponse({ status: 400, description: 'Invalid transition' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({
    status: 409,
    description:
      'Stale base, changed capacity, reused intent or late permission already used',
  })
  @ApiResponse({
    status: 422,
    description:
      'Closed window, seat not held, late permission not approved or not applicable, or override policy not published',
  })
  dropRegistration(
    @Body() dto: TertiaryRegistrationLateTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.transition(
      'drop',
      universityAuthorizationContext(req),
      dto,
    );
  }

  @Post('registrations/withdraw')
  @Roles(...TRANSITION_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Withdraw from an offering as one idempotent, versioned transition; the enrolment row is retained (FR-014)',
  })
  @ApiOkResponse({ type: Result, description: 'Withdrawal applied/replayed' })
  @ApiResponse({ status: 400, description: 'Invalid transition' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({
    status: 409,
    description: 'Stale base, changed capacity or reused intent',
  })
  @ApiResponse({
    status: 422,
    description:
      'Closed window, seat not held or the learner is outside the school',
  })
  withdrawRegistration(
    @Body() dto: RegistrationTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.transition(
      'withdraw',
      universityAuthorizationContext(req),
      dto,
    );
  }

  @Post('registrations/correct')
  @Roles(...TRANSITION_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Correct a held seat to a replacement offering as one idempotent, versioned transition (FR-011)',
  })
  @ApiOkResponse({ type: Result, description: 'Correction applied/replayed' })
  @ApiResponse({ status: 400, description: 'Invalid transition' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({
    status: 409,
    description: 'Stale base, changed capacity, full target or reused intent',
  })
  @ApiResponse({
    status: 422,
    description:
      'Closed window, seat not held, invalid target, unconfigured policy or a refused prerequisite, co-requisite, repeat, load or timetable predicate',
  })
  correctRegistration(
    @Body() dto: RegistrationTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.transition(
      'correct',
      universityAuthorizationContext(req),
      dto,
    );
  }
}
