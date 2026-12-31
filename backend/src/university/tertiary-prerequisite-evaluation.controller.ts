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
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { EvaluatePrerequisitesDto } from './dto/tertiary-prerequisite-evaluation.dto';
import { UniversityPrerequisiteEvaluationService } from './university-prerequisite-evaluation.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityTertiaryPrerequisiteEvaluationView } from './dto/university-tertiary-registration-response.dto';

/** Route access only; the TERTIARY_PREREQUISITE_EVALUATE capability is the authority. */
const PREREQUISITE_ROUTE_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * TertiaryPrerequisiteEvaluationController — FR-006 / BP-BLUEPRINT-0506-001.
 * Records an explainable prerequisite decision from immutable rule and
 * achievement versions. It reserves, enrols and charges nothing.
 */
@ApiTags('Tertiary Registration')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/prerequisite-evaluations')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryPrerequisiteEvaluationController {
  constructor(
    private readonly service: UniversityPrerequisiteEvaluationService,
  ) {}

  @Post()
  @Roles(...PREREQUISITE_ROUTE_ROLES)
  @AdmitsSchoolGrant('TERTIARY_PREREQUISITE_EVALUATE')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Evaluate a learner against the prerequisites of a course version and record the explainable decision (FR-006)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryPrerequisiteEvaluationView,
    description: 'Decision recorded or replayed',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Capability not granted or school out of scope',
  })
  @ApiResponse({
    status: 409,
    description: 'Reused intent or concurrent change',
  })
  @ApiResponse({ status: 422, description: 'Unknown learner or course' })
  evaluate(
    @Body() dto: EvaluatePrerequisitesDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.evaluate(universityAuthorizationContext(req), dto);
  }
}
