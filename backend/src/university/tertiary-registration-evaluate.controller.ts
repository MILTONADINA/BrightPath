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
import {
  EvaluateTertiaryRegistrationDto,
  TertiaryRegistrationEvaluateResponseDto,
} from './dto/tertiary-registration-evaluate.dto';
import { UniversityRegistrationEvaluateService } from './university-registration-evaluate.service';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { REGISTRATION_SUBMIT_CAPABILITY } from './university-registration-grant.helper';
import { universityAuthorizationContext } from './university-authorization-context.helper';

const REGISTRATION_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * TertiaryRegistrationEvaluateController — FR-003 / FR-004 / US-88.3.
 * POST /tertiary/registrations/evaluate reports every failing predicate per
 * offering against the same live snapshot the submit decides from. It reserves,
 * creates and consumes nothing.
 */
@ApiTags('Tertiary Registration')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryRegistrationEvaluateController {
  constructor(
    private readonly service: UniversityRegistrationEvaluateService,
  ) {}

  @Post('registrations/evaluate')
  @AdmitsSchoolGrant(REGISTRATION_SUBMIT_CAPABILITY)
  @Roles(...REGISTRATION_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Evaluate a learner registration against one consistent snapshot, reporting each failing predicate per offering (read-only)',
  })
  @ApiResponse({
    status: 200,
    description:
      'Predicates evaluated per offering with the live versions and the effective window',
    type: TertiaryRegistrationEvaluateResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Invalid registration' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Learner not found' })
  @ApiResponse({
    status: 422,
    description:
      'Offering cannot be registered, REGISTRATION_POLICY_UNCONFIGURED, or REGISTRATION_ACCOMMODATION_CLAIM_UNBOUND',
  })
  evaluateRegistration(
    @Body() dto: EvaluateTertiaryRegistrationDto,
    @Req() req: RoleScopedRequest,
  ): Promise<TertiaryRegistrationEvaluateResponseDto> {
    return this.service.evaluate(universityAuthorizationContext(req), dto);
  }
}
