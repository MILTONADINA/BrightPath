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
import { UniversityResearchExaminerService } from './university-research-examiner.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { AppointExaminerDto } from './dto/university-research-examiner.dto';
import { researchAuthorityContext } from './research-impersonation.helper';
import { ResearchSchoolScopeGuard } from './research-school-scope.guard';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { actingResearchContext } from './research-actor-context.helper';
import { researchHeldReplayView } from './research-act-replay.helper';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchExaminerAppointmentView } from './dto/university-research-examination-response.dto';

/**
 * UniversityResearchExaminerController - FR-012 / FR-013. The registrar appoints
 * a conflict-checked examiner. Authentication is required; authority is the
 * research.examiner.appoint capability, checked by the service (role labels grant
 * nothing).
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchExaminerController {
  constructor(private readonly service: UniversityResearchExaminerService) {}

  @Post(':id/examiners')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ReplayedThrough(researchHeldReplayView(RESEARCH_CAPABILITY.EXAMINER_APPOINT))
  @ApiOperation({
    summary:
      'Appoint a conflict-checked examiner under the programme rule (registrar)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchExaminerAppointmentView,
    description: 'Examiner appointed (minimised view)',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({
    status: 409,
    description:
      'RESEARCH.EXAMINER.NOT_ELIGIBLE, RESEARCH.RULE.NOT_CONFIGURED, RESEARCH.INTENT.CONFLICT',
  })
  appoint(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AppointExaminerDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.appoint(
      actingResearchContext(researchAuthorityContext(req), req),
      id,
      dto,
    );
  }
}
