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
import { UniversityResearchResultService } from './university-research-result.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { IssueResearchResultDto } from './dto/university-research-result.dto';
import { researchAuthorityContext } from './research-impersonation.helper';
import { ResearchSchoolScopeGuard } from './research-school-scope.guard';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { actingResearchContext } from './research-actor-context.helper';
import { researchHeldReplayView } from './research-act-replay.helper';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchResultView } from './dto/university-research-examination-response.dto';

/**
 * UniversityResearchResultController - FR-016 / US-77.9. The graduate board
 * issues an immutable, reasoned research result. Authentication is required;
 * authority is the research.result.issue capability, checked by the service
 * (role labels grant nothing). Approval alone never grants an award.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchResultController {
  constructor(private readonly service: UniversityResearchResultService) {}

  @Post(':id/results')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ReplayedThrough(researchHeldReplayView(RESEARCH_CAPABILITY.RESULT_ISSUE))
  @ApiOperation({
    summary:
      'Issue an immutable, source-bound research result (graduate board)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchResultView,
    description:
      'Result version recorded; the award stays pending unless the graduation rule consumes it',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or a reason has no source',
  })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({
    status: 409,
    description:
      'RESEARCH.OUTCOME.NOT_ISSUED, RESEARCH.REVIEW.REASON_REQUIRED, RESEARCH.INTENT.CONFLICT',
  })
  issue(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: IssueResearchResultDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.issue(
      actingResearchContext(researchAuthorityContext(req), req),
      id,
      dto,
    );
  }
}
