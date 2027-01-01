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
import { UniversityResearchSupervisorService } from './university-research-supervisor.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { AssignSupervisorDto } from './dto/university-research-supervisor.dto';
import { researchAuthorityContext } from './research-impersonation.helper';
import { ResearchSchoolScopeGuard } from './research-school-scope.guard';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { actingResearchContext } from './research-actor-context.helper';
import { researchHeldReplayView } from './research-act-replay.helper';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchSupervisorAssignmentView } from './dto/university-research-data-response.dto';

/**
 * UniversityResearchSupervisorController - FR-004 / FR-018 / US-77.2. Assigns a
 * supervisor under the programme rule. Authentication is required; authority is
 * the research.supervisor.assign capability, checked by the service before any
 * effect (role labels grant nothing).
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchSupervisorController {
  constructor(private readonly service: UniversityResearchSupervisorService) {}

  @Post(':id/supervisors')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ReplayedThrough(
    researchHeldReplayView(RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN),
  )
  @ApiOperation({
    summary:
      'Assign a supervisor with conflict, qualification and capacity checks',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchSupervisorAssignmentView,
    description: 'Supervisor assignment recorded',
  })
  @ApiResponse({ status: 400, description: 'Validation failed or no reason' })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({
    status: 409,
    description:
      'RESEARCH.SUPERVISOR.NOT_ELIGIBLE, RESEARCH.CONFLICT.OF_INTEREST, RESEARCH.CAPACITY.EXCEEDED, RESEARCH.RULE.NOT_CONFIGURED, RESEARCH.VERSION.CONFLICT, RESEARCH.INTENT.CONFLICT',
  })
  assign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignSupervisorDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.assign(
      actingResearchContext(researchAuthorityContext(req), req),
      id,
      dto,
    );
  }
}
