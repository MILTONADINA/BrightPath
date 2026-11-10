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
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SubmitTertiaryRegistrationDto } from './dto/tertiary-registration-submit.dto';
import { UniversityRegistrationSubmitService } from './university-registration-submit.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';

const SUBMIT_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * TertiaryRegistrationSubmitController — FR-003 / FR-005 / BP-BLUEPRINT-0505-001.
 * The validated registration: every predicate and the validated versions are
 * checked against one consistent snapshot before the aggregate commits.
 * Learner-facing submits are out of scope (LB-08).
 */
@ApiTags('Tertiary Registration')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/registrations')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryRegistrationSubmitController {
  constructor(private readonly service: UniversityRegistrationSubmitService) {}

  @Post('submit')
  @Roles(...SUBMIT_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Validate a registration against one consistent snapshot and commit it atomically (FR-003, FR-005)',
  })
  @ApiResponse({
    status: 200,
    description: 'Registration committed or replayed',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'School scope refused' })
  @ApiResponse({
    status: 409,
    description:
      'A version changed since validation, the last seat was lost, stale base or reused intent',
  })
  @ApiResponse({
    status: 422,
    description:
      'A predicate refused (membership, window, prerequisite, repeat, load, timetable) or no policy is configured',
  })
  submit(
    @Body() dto: SubmitTertiaryRegistrationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.submit(universityAuthorizationContext(req), dto);
  }
}
