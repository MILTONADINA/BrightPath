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
import { EvaluateTertiaryRegistrationDto } from './dto/tertiary-registration-evaluate.dto';
import { UniversityRegistrationEvaluateService } from './university-registration-evaluate.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';

const REGISTRATION_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * TertiaryRegistrationEvaluateController — FR-003 / FR-004.
 * POST /tertiary/registrations/evaluate reports every failing predicate per
 * offering against one consistent snapshot. It reserves nothing.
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
  @Roles(...REGISTRATION_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Evaluate a learner registration against one consistent snapshot, reporting each failing predicate per offering (read-only)',
  })
  @ApiResponse({ status: 200, description: 'Predicates evaluated' })
  @ApiResponse({ status: 400, description: 'Invalid registration' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'Learner not found' })
  @ApiResponse({ status: 422, description: 'Offering cannot be registered' })
  evaluateRegistration(
    @Body() dto: EvaluateTertiaryRegistrationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.evaluate(universityAuthorizationContext(req), dto);
  }
}
