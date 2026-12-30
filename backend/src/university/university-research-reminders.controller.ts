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
import { UniversityResearchReminderService } from './university-research-reminders.service';
import { UniversityResearchReminderRuleService } from './university-research-reminder-rule.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  CreateReminderDto,
  CreateReminderRuleDto,
  RecordReminderConsentDto,
} from './dto/university-research-reminders.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import {
  UniversityResearchReminderConsentView,
  UniversityResearchReminderRuleView,
  UniversityResearchReminderView,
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
 * UniversityResearchReminderController - FR-019 / US-77.11. A programme approves a
 * due-work reminder rule, a school records recipient consent, and the assigned
 * supervisor dispatches a reminder. Each route validates its DTO and is documented.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchReminderController {
  constructor(
    private readonly service: UniversityResearchReminderService,
    private readonly rules: UniversityResearchReminderRuleService,
  ) {}

  @Post('reminder-rules')
  @Roles(...PROGRAMME_ROLES)
  @ApiOperation({
    summary: 'Approve a due-work reminder rule (versioned, no default cadence)',
  })
  @ApiResponse({
    status: 201,
    type: UniversityResearchReminderRuleView,
    description: 'Reminder rule version recorded',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 404, description: 'Programme not found' })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  createRule(
    @Body() dto: CreateReminderRuleDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.rules.createRule(universityAuthorizationContext(req), dto);
  }

  @Post('reminder-consents')
  @Roles(...PROGRAMME_ROLES)
  @ApiOperation({
    summary: 'Record a recipient consent or withdrawal for a reminder purpose',
  })
  @ApiResponse({
    status: 201,
    type: UniversityResearchReminderConsentView,
    description: 'Consent ledger entry recorded',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'School outside caller scope' })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  recordConsent(
    @Body() dto: RecordReminderConsentDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.rules.recordConsent(universityAuthorizationContext(req), dto);
  }

  @Post(':id/reminders')
  @Roles(...SUPERVISOR_ROLES)
  @ApiOperation({
    summary:
      'Dispatch a reminder for approved due work to a consented recipient (assigned supervisor)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchReminderView,
    description: 'Reminder recorded with delivery state',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({
    status: 409,
    description:
      'RESEARCH.RULE.NOT_CONFIGURED, RESEARCH.CONSENT.REQUIRED, RESEARCH.PURPOSE.MISMATCH or RESEARCH.INTENT.CONFLICT',
  })
  dispatch(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateReminderDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.dispatch(universityAuthorizationContext(req), id, dto);
  }
}
