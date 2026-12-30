import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  UniversityResearchOwnProjectPageDto,
  UniversityResearchOwnProjectsQueryDto,
} from './dto/university-research-own-projects.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { ResearchSchoolScopeGuard } from './research-school-scope.guard';
import { UniversityResearchOwnProjectsService } from './university-research-own-projects.service';

/**
 * Feature 77 FR-032: the student picks the thesis project from their own
 * list. Role labels grant nothing (@SkipRoles); the student relationship is
 * resolved by the service from the JWT subject.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchOwnProjectsController {
  constructor(private readonly service: UniversityResearchOwnProjectsService) {}

  @Get('own/projects')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({
    summary: "The caller's own research projects (student), keyset paged",
  })
  @ApiOkResponse({ type: UniversityResearchOwnProjectPageDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Not authenticated' })
  list(
    @Query() query: UniversityResearchOwnProjectsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.list(universityAuthorizationContext(req), query);
  }
}
