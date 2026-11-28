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
import { ClassifyRegistrationCoverageDto } from './dto/tertiary-registration-coverage.dto';
import { UniversityRegistrationCoverageService } from './university-registration-coverage.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityRegistrationCoverageView } from './dto/university-tertiary-registration-response.dto';

const COVERAGE_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * UniversityRegistrationCoverageController — FR-001 / US-88.1.
 * POST /university/registration/coverage/classify classifies a proposal's
 * coverage claims. It is a control only and emits no effect.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityRegistrationCoverageController {
  constructor(
    private readonly service: UniversityRegistrationCoverageService,
  ) {}

  @Post('registration/coverage/classify')
  @Roles(...COVERAGE_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Classify registration coverage separately from timetable, attendance, progression and examination (control only, no effect)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityRegistrationCoverageView,
    description: 'Coverage classification returned',
  })
  @ApiResponse({ status: 400, description: 'Invalid proposal' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  classifyCoverage(
    @Body() dto: ClassifyRegistrationCoverageDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.classify(universityAuthorizationContext(req), dto);
  }
}
