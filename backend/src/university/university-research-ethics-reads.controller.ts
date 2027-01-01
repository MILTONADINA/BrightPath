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
import { UniversityResearchEthicsReadsService } from './university-research-ethics-reads.service';
import {
  ResearchEthicsRequestQueryDto,
  ResearchProjectPageView,
  ResearchScreenPageQueryDto,
} from './dto/university-research-screen-reads.dto';
import { UniversityResearchEthicsApprovalPageView } from './dto/university-research-data-response.dto';

/** Feature 77 FR-035 / FR-036: the named ethics approver's reads. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchEthicsReadsController {
  constructor(private readonly service: UniversityResearchEthicsReadsService) {}

  @Get('ethics/requests')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({
    summary: 'Projects waiting for, or holding, an ethics approval',
  })
  @ProjectedResponse(ResearchProjectPageView)
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  requests(
    @Query() query: ResearchEthicsRequestQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.requests(researchScreenCaller(req), query);
  }

  @Get(':id/ethics-approvals')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({ summary: 'The ethics approvals of one project' })
  @ProjectedResponse(UniversityResearchEthicsApprovalPageView)
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  approvals(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ResearchScreenPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.approvals(researchScreenCaller(req), id, query);
  }
}
