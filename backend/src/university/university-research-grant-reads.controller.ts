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
import { UniversityResearchGrantReadsService } from './university-research-grant-reads.service';
import {
  ResearchGrantPageView,
  ResearchProjectPageView,
  ResearchRecipientPageView,
  ResearchScreenPageQueryDto,
} from './dto/university-research-screen-reads.dto';

/** Feature 77 FR-037: the named grant issuer's reads. */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchGrantReadsController {
  constructor(private readonly service: UniversityResearchGrantReadsService) {}

  @Get('grants/projects')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({ summary: 'Approved projects of the acting school' })
  @ProjectedResponse(ResearchProjectPageView)
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  projects(
    @Query() query: ResearchScreenPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.projects(researchScreenCaller(req), query);
  }

  @Get(':id/grants')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({ summary: 'The data grants of one project' })
  @ProjectedResponse(ResearchGrantPageView)
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  grants(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ResearchScreenPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.grants(researchScreenCaller(req), id, query);
  }

  @Get(':id/grant-recipients')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({ summary: 'Members who may hold a data grant' })
  @ProjectedResponse(ResearchRecipientPageView)
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  recipients(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ResearchScreenPageQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.recipients(researchScreenCaller(req), id, query);
  }
}
