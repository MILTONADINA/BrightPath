import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityExamEligibilityService } from './university-exam-eligibility.service';
import { UniversityExamEligibilityPolicyService } from './university-exam-eligibility-policy.service';
import {
  AppealExamRestrictionDto,
  RecordEligibilityPolicyDto,
  RecordExamRestrictionDto,
} from './dto/university-exam-eligibility.dto';
import { EXAM_ADMIN_ROLES } from './university-exams.roles';
import { RequiresExamCapability } from './university-exam-capability.guard';
import {
  UniversityExamEligibilityOutcomeView,
  UniversityExamEligibilityPolicyView,
  UniversityExamRestrictionView,
} from './dto/university-exam-registration-response.dto';

/** Policy and restriction decisions need separate senior authority (FR-014). */
const ELIGIBILITY_DECISION_ROLES = [
  UserRole.VICE_CHANCELLOR,
  UserRole.DEAN,
] as const;

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/exams')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityExamEligibilityController {
  constructor(
    private readonly eligibility: UniversityExamEligibilityService,
    private readonly policies: UniversityExamEligibilityPolicyService,
  ) {}

  @Post('eligibility-policies')
  @Roles(...ELIGIBILITY_DECISION_ROLES)
  @RequiresExamCapability('EXAM_ELIGIBILITY_DECIDE')
  @ApiOperation({
    summary: 'Record a versioned exam eligibility policy (FR-014)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamEligibilityPolicyView,
    description: 'Policy version recorded',
  })
  recordPolicy(
    @Body() dto: RecordEligibilityPolicyDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.policies.recordPolicy(universityAuthorizationContext(req), dto);
  }

  @Post('registrations/:id/restrictions')
  @Roles(...ELIGIBILITY_DECISION_ROLES)
  @RequiresExamCapability('EXAM_ELIGIBILITY_DECIDE')
  @ApiOperation({
    summary: 'Record a least-impact, noticed exam restriction (FR-014)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityExamRestrictionView,
    description: 'Restriction recorded',
  })
  recordRestriction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordExamRestrictionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.eligibility.recordRestriction(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @Post('restrictions/:id/appeals')
  @Roles(...EXAM_ADMIN_ROLES)
  @RequiresExamCapability('EXAM_ELIGIBILITY_DECIDE')
  @ApiOperation({ summary: 'Appeal an exam restriction (FR-014)' })
  @ApiResponse({
    status: 201,
    type: UniversityExamRestrictionView,
    description: 'Restriction placed under appeal',
  })
  appealRestriction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AppealExamRestrictionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.eligibility.appealRestriction(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @Get('registrations/:id/eligibility')
  @Roles(...EXAM_ADMIN_ROLES)
  @ApiOperation({
    summary: 'Read the eligibility outcome for a registration (FR-014)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityExamEligibilityOutcomeView,
    description: 'Eligibility outcome',
  })
  evaluate(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.eligibility.evaluate(universityAuthorizationContext(req), id);
  }
}
