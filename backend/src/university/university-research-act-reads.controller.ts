import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ProjectedResponse } from '../common/validation/response-projection';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { ResearchSchoolScopeGuard } from './research-school-scope.guard';
import { researchScreenCaller } from './research-screen-caller.helper';
import { UniversityResearchActReadsService } from './university-research-act-reads.service';
import {
  ResearchActChoicePageView,
  ResearchActPeopleQueryDto,
  ResearchActProjectPageView,
  ResearchActProjectQueryDto,
  ResearchActRecordQueryDto,
} from './dto/university-research-act-reads.dto';

/**
 * Feature 77 FR-040: what the person who assigns, appoints, examines or issues
 * picks from, so that nothing is typed.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchActReadsController {
  constructor(private readonly service: UniversityResearchActReadsService) {}

  @Get('acts/projects')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({ summary: 'Projects the caller may act on' })
  @ProjectedResponse(ResearchActProjectPageView)
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  projects(
    @Query() query: ResearchActProjectQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.projects(researchScreenCaller(req), query);
  }

  @Get('acts/:id/people')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({ summary: 'Staff who may supervise or examine a project' })
  @ProjectedResponse(ResearchActChoicePageView)
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  people(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ResearchActPeopleQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.people(researchScreenCaller(req), id, query);
  }

  @Get('acts/:id/records')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({ summary: 'The stored records an examination step names' })
  @ProjectedResponse(ResearchActChoicePageView)
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  records(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ResearchActRecordQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.records(researchScreenCaller(req), id, query);
  }
}
