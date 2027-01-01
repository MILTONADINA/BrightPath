import { ResearchSupervisorStepUpGuard } from './research-supervisor-step-up.guard';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { researchAuthorityContext } from './research-impersonation.helper';
import { ApiTertiaryReadOk } from './university-tertiary-http.helper';
import { ResearchGovernanceService } from './panels/research-governance.service';
import { ResearchGovernanceQueryService } from './panels/research-governance-query.service';
import type { ResearchGovernanceCommand } from './panels/research-governance-command';
import {
  LifecycleIdParamsDto,
  ResearchDecisionQueryDto,
  ResearchDecisionView,
  ResearchDecisionWriteDto,
} from './dto/university-research-decision-ledger.dto';
import { LifecycleSchoolQueryDto } from './dto/university-research-lifecycle.dto';
import { ApiUniversityLifecycleSuccess } from './university-research-lifecycle.docs';
import {
  researchDecisionCommand,
  researchDecisionView,
} from './university-research-lifecycle-views.helper';

const RECORD = 'university.research_decision.record';
const READ = 'university.research_decision.read';

/** Feature 77 FR-031: a stored school grant opens; the named approver decides. */
@ApiTags('University research panel and capability decisions')
@ApiBearerAuth('supabase-jwt')
@Controller('university/governance/research-decisions')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchDecisionsController {
  constructor(
    private readonly decisions: ResearchGovernanceService,
    private readonly reads: ResearchGovernanceQueryService,
  ) {}

  @AdmitsSchoolGrant(RECORD)
  @UseGuards(ResearchSupervisorStepUpGuard)
  @Post('appointments')
  @HttpCode(200)
  @ApiOperation({ summary: 'Append an independent panel appointment' })
  @ProjectResponseOnto(ResearchDecisionView)
  @ApiUniversityLifecycleSuccess('Recorded decision', ResearchDecisionView)
  appoint(
    @Body() dto: ResearchDecisionWriteDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.decide(req, dto, 'appoint');
  }

  @AdmitsSchoolGrant(RECORD)
  @UseGuards(ResearchSupervisorStepUpGuard)
  @Post('endings')
  @HttpCode(200)
  @ApiOperation({ summary: 'Append the ending of a panel appointment' })
  @ProjectResponseOnto(ResearchDecisionView)
  @ApiUniversityLifecycleSuccess('Recorded decision', ResearchDecisionView)
  end(@Body() dto: ResearchDecisionWriteDto, @Req() req: RoleScopedRequest) {
    return this.decide(req, dto, 'end');
  }

  @AdmitsSchoolGrant(RECORD)
  @UseGuards(ResearchSupervisorStepUpGuard)
  @Post('capability-issues')
  @HttpCode(200)
  @ApiOperation({ summary: 'Append an independent research capability issue' })
  @ProjectResponseOnto(ResearchDecisionView)
  @ApiUniversityLifecycleSuccess('Recorded decision', ResearchDecisionView)
  issue(@Body() dto: ResearchDecisionWriteDto, @Req() req: RoleScopedRequest) {
    return this.decide(req, dto, 'issue');
  }

  @AdmitsSchoolGrant(RECORD)
  @UseGuards(ResearchSupervisorStepUpGuard)
  @Post('capability-revocations')
  @HttpCode(200)
  @ApiOperation({ summary: 'Append the revocation of a research capability' })
  @ProjectResponseOnto(ResearchDecisionView)
  @ApiUniversityLifecycleSuccess('Recorded decision', ResearchDecisionView)
  revoke(@Body() dto: ResearchDecisionWriteDto, @Req() req: RoleScopedRequest) {
    return this.decide(req, dto, 'revoke');
  }

  @AdmitsSchoolGrant(READ)
  @Get('current')
  @ApiOperation({ summary: 'Read the appointment or capability in force' })
  @ProjectResponseOnto(ResearchDecisionView)
  @ApiTertiaryReadOk(ResearchDecisionView, 'Decision in force')
  async current(
    @Query() dto: ResearchDecisionQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return researchDecisionView(
      await this.reads.current(
        researchAuthorityContext(req),
        dto.organization_id,
        dto.resource_id,
        dto.action,
      ),
    );
  }

  @AdmitsSchoolGrant(READ)
  @Get('versions/:id')
  @ApiOperation({ summary: 'Read one exact recorded decision' })
  @ProjectResponseOnto(ResearchDecisionView)
  @ApiTertiaryReadOk(ResearchDecisionView, 'Recorded decision')
  async version(
    @Param() params: LifecycleIdParamsDto,
    @Query() dto: LifecycleSchoolQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return researchDecisionView(
      await this.reads.version(
        researchAuthorityContext(req),
        dto.organization_id,
        params.id,
      ),
    );
  }

  private async decide(
    req: RoleScopedRequest,
    dto: ResearchDecisionWriteDto,
    action: ResearchGovernanceCommand['action'],
  ) {
    return researchDecisionView(
      await this.decisions.decide(
        researchAuthorityContext(req),
        researchDecisionCommand(dto, action),
      ),
    );
  }
}
