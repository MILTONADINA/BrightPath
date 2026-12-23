import { ProjectResponseOnto } from '../common/validation/response-projection';
import { ApiTertiaryReadOk } from './university-tertiary-http.helper';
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
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ResearchGovernanceService } from './panels/research-governance.service';
import { ResearchGovernanceQueryService } from './panels/research-governance-query.service';
import type { ResearchGovernanceCommand } from './panels/research-governance-command';
import {
  LifecycleIdParamsDto,
  ResearchDecisionQueryDto,
  ResearchDecisionView,
  ResearchDecisionWriteDto,
} from './dto/university-governance.dto';
import { LifecycleSchoolQueryDto } from './dto/university-lifecycle.dto';
import { ApiUniversityLifecycleSuccess } from './university-lifecycle.docs';
import { GOVERNANCE_ROUTE_ROLES } from './university-governance-roles';
import { lifecycleActor } from './university-lifecycle-http.helper';
import { ApproverPromptInterceptor } from './approver-prompt.interceptor';
import {
  researchDecisionCommand,
  researchDecisionView,
} from './university-governance-http.helper';

@ApiTags('University research panel and capability decisions')
@ApiBearerAuth('supabase-jwt')
@Controller('university/governance/research-decisions')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...GOVERNANCE_ROUTE_ROLES)
@UseInterceptors(ApproverPromptInterceptor)
export class UniversityResearchDecisionsController {
  constructor(
    private readonly decisions: ResearchGovernanceService,
    private readonly reads: ResearchGovernanceQueryService,
  ) {}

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
  @Post('endings')
  @HttpCode(200)
  @ApiOperation({ summary: 'Append the ending of a panel appointment' })
  @ProjectResponseOnto(ResearchDecisionView)
  @ApiUniversityLifecycleSuccess('Recorded decision', ResearchDecisionView)
  end(@Body() dto: ResearchDecisionWriteDto, @Req() req: RoleScopedRequest) {
    return this.decide(req, dto, 'end');
  }
  @Post('capability-issues')
  @HttpCode(200)
  @ApiOperation({ summary: 'Append an independent research capability issue' })
  @ProjectResponseOnto(ResearchDecisionView)
  @ApiUniversityLifecycleSuccess('Recorded decision', ResearchDecisionView)
  issue(@Body() dto: ResearchDecisionWriteDto, @Req() req: RoleScopedRequest) {
    return this.decide(req, dto, 'issue');
  }
  @Post('capability-revocations')
  @HttpCode(200)
  @ApiOperation({ summary: 'Append the revocation of a research capability' })
  @ProjectResponseOnto(ResearchDecisionView)
  @ApiUniversityLifecycleSuccess('Recorded decision', ResearchDecisionView)
  revoke(@Body() dto: ResearchDecisionWriteDto, @Req() req: RoleScopedRequest) {
    return this.decide(req, dto, 'revoke');
  }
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
        lifecycleActor(req),
        dto.organization_id,
        dto.resource_id,
        dto.action,
      ),
    );
  }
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
        lifecycleActor(req),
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
        lifecycleActor(req),
        researchDecisionCommand(dto, action),
      ),
    );
  }
}
