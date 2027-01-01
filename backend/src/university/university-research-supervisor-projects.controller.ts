import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  ActiveAssignmentList,
  ActiveAssignmentView,
  EndSupervisionDto,
  SupervisorAssignmentQuery,
  SupervisorChoicesQuery,
  SupervisorProjectPage,
} from './dto/university-research-supervisor-records.dto';
import { AssignSupervisorDto } from './dto/university-research-supervisor.dto';
import { UniversityResearchSupervisorAssignmentView } from './dto/university-research-data-response.dto';
import { researchAuthorityContext } from './research-impersonation.helper';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { actingResearchContext } from './research-actor-context.helper';
import { researchHeldReplayView } from './research-act-replay.helper';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { SUPERVISOR_QUALIFICATION_MANAGE } from './research-staff-records.capabilities';
import { ResearchSupervisorStepUpGuard } from './research-supervisor-step-up.guard';
import { SupervisorProjectsService } from './university-research-supervisor-projects.service';

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class SupervisorProjectsController {
  constructor(private readonly service: SupervisorProjectsService) {}

  @Get('supervisor-projects')
  @AdmitsSchoolGrant(SUPERVISOR_QUALIFICATION_MANAGE)
  @ApiOperation({ summary: 'List research projects for supervision' })
  @ProjectedResponse(SupervisorProjectPage, {
    description: 'Projects in one held school',
  })
  projects(
    @Req() req: RoleScopedRequest,
    @Query() query: SupervisorChoicesQuery,
  ) {
    return this.service.projects(researchAuthorityContext(req), query);
  }

  @Get('supervisor-projects/:id/assignments')
  @AdmitsSchoolGrant(SUPERVISOR_QUALIFICATION_MANAGE)
  @ApiOperation({
    summary: 'Current assignments for one supervisor and project',
  })
  @ProjectedResponse(ActiveAssignmentList, {
    description: 'Current assignments',
  })
  list(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: SupervisorAssignmentQuery,
  ) {
    return this.service.list(
      researchAuthorityContext(req),
      id,
      query.supervisor_id,
    );
  }

  @Post('supervisor-projects/:id/assignments')
  @AdmitsSchoolGrant(SUPERVISOR_QUALIFICATION_MANAGE)
  @UseGuards(ResearchSupervisorStepUpGuard)
  @ReplayedThrough(
    researchHeldReplayView(RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN),
  )
  @ApiOperation({ summary: 'Assign under the current supervision rule' })
  @ProjectedResponse(UniversityResearchSupervisorAssignmentView, {
    created: true,
    description: 'Recorded assignment',
  })
  assign(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AssignSupervisorDto,
  ) {
    return this.service.assign(
      actingResearchContext(researchAuthorityContext(req), req),
      id,
      body,
    );
  }

  @Post('supervisor-projects/:id/assignments/:assignmentId/end')
  @HttpCode(200)
  @AdmitsSchoolGrant(SUPERVISOR_QUALIFICATION_MANAGE)
  @UseGuards(ResearchSupervisorStepUpGuard)
  @ApiOperation({ summary: 'End another holder’s supervisor assignment' })
  @ProjectedResponse(ActiveAssignmentView, { description: 'Ended assignment' })
  end(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @Body() body: EndSupervisionDto,
  ) {
    return this.service.end(
      actingResearchContext(researchAuthorityContext(req), req),
      id,
      assignmentId,
      body.reason,
    );
  }
}
