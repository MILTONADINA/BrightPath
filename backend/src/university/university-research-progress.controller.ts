import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UniversityResearchProgressService } from './university-research-progress.service';
import { UniversityResearchProgressRuleService } from './university-research-progress-rule.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  CreateProgressCheckInDto,
  CreateProgressRuleDto,
} from './dto/university-research-progress.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import {
  UniversityResearchProgressRecordView,
  UniversityResearchProgressRuleView,
} from './dto/university-research-schedule-response.dto';

const PROGRAMME_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.HOD,
] as const;

const SUPERVISOR_ROLES = [
  UserRole.ADMIN,
  UserRole.HOD,
  UserRole.SENIOR_LECTURER,
  UserRole.LECTURER,
] as const;

/**
 * UniversityResearchProgressController - FR-008 / US-77.4. A programme approves
 * its progress rule; the assigned supervisor records a check-in against it.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchProgressController {
  constructor(
    private readonly service: UniversityResearchProgressService,
    private readonly rules: UniversityResearchProgressRuleService,
  ) {}

  @Post('progress-rules')
  @Roles(...PROGRAMME_ROLES)
  @ApiOperation({
    summary:
      'Approve a programme progress rule (frequency and minimum audience)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityResearchProgressRuleView,
    description: 'Progress rule version recorded',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 404, description: 'Programme not found' })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  createRule(
    @Body() dto: CreateProgressRuleDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.rules.createRule(universityAuthorizationContext(req), dto);
  }

  @Post(':id/progress')
  @Roles(...SUPERVISOR_ROLES)
  @ApiOperation({
    summary:
      'Record a supervision check-in at the programme frequency (assigned supervisor only)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchProgressRecordView,
    description: 'Check-in recorded with next due date',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({
    status: 409,
    description: 'RESEARCH.RULE.NOT_CONFIGURED or RESEARCH.INTENT.CONFLICT',
  })
  createCheckIn(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateProgressCheckInDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createCheckIn(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }
}
