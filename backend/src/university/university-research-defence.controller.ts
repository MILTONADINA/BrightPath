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
import { UniversityResearchDefenceService } from './university-research-defence.service';
import { UniversityResearchDecisionService } from './university-research-decision.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  IssueDecisionDto,
  RecordDefenceDto,
} from './dto/university-research-defence.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { researchAuthorityContext } from './research-impersonation.helper';
import {
  ExaminationGrantScope,
  ResearchSchoolScopeGuard,
} from './research-school-scope.guard';
import {
  UniversityResearchDefenceView,
  UniversityResearchExaminationDecisionView,
} from './dto/university-research-examination-response.dto';

/**
 * UniversityResearchDefenceController - FR-014 / US-77.7. Records a defence
 * against its school-local interval, and issues the reasoned decision by the
 * appointed examiner. Authentication is required; authority is checked by the
 * services (capability for the defence record, appointment for the decision).
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@ExaminationGrantScope()
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchDefenceController {
  constructor(
    private readonly defences: UniversityResearchDefenceService,
    private readonly decisions: UniversityResearchDecisionService,
  ) {}

  @Post(':id/defences')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({
    summary:
      'Record a defence against its school-local interval, attendance and vocabulary version (registrar)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchDefenceView,
    description: 'Defence recorded',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or accommodation required',
  })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({
    status: 409,
    description: 'RESEARCH.RULE.NOT_CONFIGURED, RESEARCH.INTENT.CONFLICT',
  })
  recordDefence(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordDefenceDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.defences.record(researchAuthorityContext(req), id, dto);
  }

  @Post(':id/decisions')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({
    summary:
      'Issue a reasoned decision on an attended defence (appointed examiner)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchExaminationDecisionView,
    description: 'Decision issued',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or reason required',
  })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({
    status: 409,
    description:
      'RESEARCH.OUTCOME.NOT_ISSUED, RESEARCH.DECISION.LABEL_NOT_APPROVED, RESEARCH.RULE.NOT_CONFIGURED, RESEARCH.INTENT.CONFLICT',
  })
  issueDecision(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: IssueDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.decisions.issue(universityAuthorizationContext(req), id, dto);
  }
}
