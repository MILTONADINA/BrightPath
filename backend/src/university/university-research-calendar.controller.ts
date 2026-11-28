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
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UniversityResearchCalendarService } from './university-research-calendar.service';
import { UniversityResearchTimePolicyService } from './university-research-time-policy.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  RecordCalendarIntervalDto,
  RecordSchoolTimePolicyDto,
} from './dto/university-research-calendar.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import {
  UniversityResearchCalendarIntervalView,
  UniversityResearchDeadlineStateView,
  UniversityResearchSchoolTimePolicyView,
} from './dto/university-research-schedule-response.dto';

const PROGRAMME_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.HOD,
] as const;

const SCHEDULING_ROLES = [
  UserRole.ADMIN,
  UserRole.REGISTRAR,
  UserRole.HOD,
  UserRole.SENIOR_LECTURER,
  UserRole.LECTURER,
] as const;

/**
 * UniversityResearchCalendarController - FR-023. Schools record a timezone policy;
 * defence and deadline intervals are stored on the school-local calendar day. The
 * role list is a coarse gate; the service applies the relationship check.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchCalendarController {
  constructor(
    private readonly service: UniversityResearchCalendarService,
    private readonly policies: UniversityResearchTimePolicyService,
  ) {}

  @Post('school-time-policies')
  @Roles(...PROGRAMME_ROLES)
  @ApiOperation({
    summary: 'Record a school timezone policy version (no default timezone)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityResearchSchoolTimePolicyView,
    description: 'School timezone policy recorded',
  })
  @ApiResponse({ status: 400, description: 'RESEARCH.INTERVAL.INVALID' })
  @ApiResponse({ status: 404, description: 'School not found' })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  recordPolicy(
    @Body() dto: RecordSchoolTimePolicyDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.policies.recordPolicy(universityAuthorizationContext(req), dto);
  }

  @Post(':id/calendar-intervals')
  @Roles(...SCHEDULING_ROLES)
  @ApiOperation({
    summary:
      'Record a defence (registrar scope) or deadline (supervisor) interval in school-local time',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchCalendarIntervalView,
    description: 'Interval recorded with school-local days',
  })
  @ApiResponse({ status: 400, description: 'RESEARCH.INTERVAL.INVALID' })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({
    status: 409,
    description: 'RESEARCH.RULE.NOT_CONFIGURED or RESEARCH.INTENT.CONFLICT',
  })
  recordInterval(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordCalendarIntervalDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.recordInterval(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @Get(':id/deadline-state')
  @Roles(...SCHEDULING_ROLES)
  @ApiOperation({
    summary:
      'Deadline state on the school-local day (before, on, after) and rule-review flag',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: UniversityResearchDeadlineStateView,
    description: 'Deadline state for the latest deadline',
  })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'No deadline recorded' })
  deadlineState(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.deadlineState(universityAuthorizationContext(req), id);
  }
}
