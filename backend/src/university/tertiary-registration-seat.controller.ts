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
import {
  RegistrationTransitionDto,
  TertiaryRegistrationLateTransitionDto,
  TertiaryRegistrationTransitionResultDto,
} from './dto/tertiary-registration-transition.dto';
import { UniversityRegistrationTransitionService } from './university-registration-transition.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import {
  REGISTRATION_TRANSITION_CAPABILITY as CAPABILITY,
  registrationTransitionReplayView,
} from './university-registration-grant.helper';

/**
 * TertiaryRegistrationSeatController — FR-010 / FR-013, BP-BLUEPRINT-0508-*.
 * Add and swap are distinct idempotent versioned transitions. Each one changes
 * seats through the same Serializable path as correct, drop and withdraw.
 */
@ApiTags('Tertiary Registration')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryRegistrationSeatController {
  constructor(
    private readonly service: UniversityRegistrationTransitionService,
  ) {}

  @Post('registrations/add')
  @AdmitsSchoolGrant(CAPABILITY.add)
  @ReplayedThrough(registrationTransitionReplayView)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Add a seat in an offering as one idempotent, versioned transition with prior membership kept (FR-010)',
  })
  @ApiOkResponse({
    type: TertiaryRegistrationTransitionResultDto,
    description: 'Add applied or replayed',
  })
  @ApiResponse({ status: 400, description: 'Invalid transition' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({
    status: 409,
    description:
      'Stale base, changed capacity, full offering, already enrolled or reused intent',
  })
  @ApiResponse({ status: 422, description: 'Closed window' })
  addRegistration(
    @Body() dto: RegistrationTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.transition(
      'add',
      universityAuthorizationContext(req),
      dto,
    );
  }

  @Post('registrations/swap')
  @AdmitsSchoolGrant(CAPABILITY.swap)
  @ReplayedThrough(registrationTransitionReplayView)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Swap a held seat for a target seat as one atomic, idempotent, versioned transition. After the deadline it needs an approved late permission or accommodation under a published override policy (FR-013, FR-009)',
  })
  @ApiOkResponse({
    type: TertiaryRegistrationTransitionResultDto,
    description: 'Swap applied or replayed',
  })
  @ApiResponse({ status: 400, description: 'Invalid transition' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({
    status: 409,
    description:
      'Stale base, changed capacity, full target, reused intent or late permission already used',
  })
  @ApiResponse({
    status: 422,
    description:
      'Closed window, seat not held, invalid target, late permission not approved or not applicable, or override policy not published',
  })
  swapRegistration(
    @Body() dto: TertiaryRegistrationLateTransitionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.transition(
      'swap',
      universityAuthorizationContext(req),
      dto,
    );
  }
}
