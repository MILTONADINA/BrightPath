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
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UniversityResearchSupervisionReadService } from './university-research-supervision-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  UniversityResearchAssignedProjectPageDto,
  UniversityResearchSupervisionAssignedQueryDto,
  UniversityResearchSupervisionCapacityQueryDto,
  UniversityResearchSupervisionCapacityViewDto,
} from './dto/university-research-supervision-read.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { researchAuthorityContext } from './research-impersonation.helper';
import { ResearchSchoolScopeGuard } from './research-school-scope.guard';

/**
 * UniversityResearchSupervisionReadController - FR-018 / FR-022 / US-77.2.
 * Read-only supervision views. Authentication is required; role labels grant
 * nothing (@SkipRoles), authority is the caller's supervision relationship or
 * the research.supervisor.assign capability, checked by the service.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchSupervisionReadController {
  constructor(
    private readonly service: UniversityResearchSupervisionReadService,
  ) {}

  @Get('supervision/assigned')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({
    summary:
      'Research projects the caller supervises (effective assignments), keyset paged',
  })
  @ApiOkResponse({ type: UniversityResearchAssignedProjectPageDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Not authenticated' })
  assigned(
    @Query() query: UniversityResearchSupervisionAssignedQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.assigned(universityAuthorizationContext(req), query);
  }

  @Get(':id/supervision-capacity')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({
    summary:
      'Supervisor capacity gauge under the current versioned programme rule',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: UniversityResearchSupervisionCapacityViewDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({
    status: 404,
    description: 'Research project or supervisor not found',
  })
  capacity(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: UniversityResearchSupervisionCapacityQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.capacity(researchAuthorityContext(req), id, query);
  }
}
