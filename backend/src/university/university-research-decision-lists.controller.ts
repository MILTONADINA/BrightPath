import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { researchAuthorityContext } from './research-impersonation.helper';
import { ApiTertiaryReadOk } from './university-tertiary-http.helper';
import { ResearchGovernanceListsService } from './panels/research-governance-lists.service';
import {
  ResearchDecisionChoiceListView,
  ResearchDecisionChoiceQueryDto,
  ResearchDecisionListQueryDto,
  ResearchDecisionListView,
} from './dto/university-research-decision-list.dto';

/** Feature 77 FR-035: a stored school grant opens; the named approver reads. */
@ApiTags('University research panel and capability decisions')
@ApiBearerAuth('supabase-jwt')
@Controller('university/governance/research-decisions')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchDecisionListsController {
  constructor(private readonly lists: ResearchGovernanceListsService) {}

  @AdmitsSchoolGrant('university.research_decision.read')
  @Get()
  @ApiOperation({ summary: 'List the decisions of the families you approve' })
  @ProjectResponseOnto(ResearchDecisionListView)
  @ApiTertiaryReadOk(ResearchDecisionListView, 'Appointments and issues')
  list(
    @Query() dto: ResearchDecisionListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.lists.decisions(researchAuthorityContext(req), {
      organizationId: dto.organization_id,
      cursor: dto.cursor,
    });
  }

  @AdmitsSchoolGrant('university.research_decision.record')
  @Get('choices')
  @ApiOperation({
    summary: 'List the projects, capabilities or people a decision may name',
  })
  @ProjectResponseOnto(ResearchDecisionChoiceListView)
  @ApiTertiaryReadOk(ResearchDecisionChoiceListView, 'Choices')
  choices(
    @Query() dto: ResearchDecisionChoiceQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const context = researchAuthorityContext(req);
    const page = {
      organizationId: dto.organization_id,
      cursor: dto.cursor,
    };
    if (dto.kind === 'capability')
      return this.lists.capabilities(context, page);
    return dto.kind === 'project'
      ? this.lists.projects(context, page)
      : this.lists.people(context, page);
  }
}
