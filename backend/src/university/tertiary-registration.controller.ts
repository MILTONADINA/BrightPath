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
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CommitTertiaryRegistrationDto,
  TertiaryRegistrationCommitResponseDto,
} from './dto/tertiary-registration-commit.dto';
import { UniversityRegistrationAdmittedCommitService } from './university-registration-admitted-commit.service';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import {
  REGISTRATION_SUBMIT_CAPABILITY,
  tertiaryRegistrationReplayView,
} from './university-registration-grant.helper';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { universityAuthorizationContext } from './university-authorization-context.helper';

const REGISTRATION_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * TertiaryRegistrationController — FR-007 / BP-BLUEPRINT-0507-001.
 * POST /tertiary/registrations commits one idempotent registration aggregate
 * with per-course reservations. Learner-facing commits are out of scope (LB-08).
 */
@ApiTags('Tertiary Registration')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryRegistrationController {
  constructor(
    private readonly service: UniversityRegistrationAdmittedCommitService,
  ) {}

  @Post('registrations')
  @AdmitsSchoolGrant(REGISTRATION_SUBMIT_CAPABILITY)
  @ReplayedThrough(tertiaryRegistrationReplayView)
  @Roles(...REGISTRATION_ROLES)
  @HttpCode(HttpStatus.OK)
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Commit an idempotent registration aggregate with atomic per-course seat reservations',
  })
  @ApiResponse({
    status: 200,
    description:
      'Registration committed, partially committed or replayed, with per-course outcomes and the fee decision',
    type: TertiaryRegistrationCommitResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid registration' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({
    status: 409,
    description:
      'Stale base, reused intent, or TERTIARY.REGISTRATION.CAPACITY_CONFLICT (per-course diagnostics in details.diagnostics)',
  })
  @ApiResponse({
    status: 422,
    description:
      'Offering cannot be registered, or TERTIARY.REGISTRATION.FEE_POLICY_INVALID',
  })
  commitRegistration(
    @Body() dto: CommitTertiaryRegistrationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.commit(universityAuthorizationContext(req), dto);
  }
}
