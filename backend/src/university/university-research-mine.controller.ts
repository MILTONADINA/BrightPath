import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { UniversityKeysetQueryDto } from './dto/university-thesis-list.dto';
import { UniversityOwnResearchProjectPageDto } from './dto/university-research-mine.dto';
import { refuseResearchImpersonation } from './research-impersonation.helper';
import { ResearchSchoolScopeGuard } from './research-school-scope.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityResearchMineService } from './university-research-mine.service';

/**
 * Feature 77 FR-011: the student relationship is the authority. The rows are
 * found from the signed-in subject, never from a supplied id.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Refused' })
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchMineController {
  constructor(private readonly service: UniversityResearchMineService) {}

  @Get('mine')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({ summary: 'Own research projects (student), keyset paged' })
  @ApiOkResponse({ type: UniversityOwnResearchProjectPageDto })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: UniversityKeysetQueryDto,
  ) {
    refuseResearchImpersonation(req, 'research_route');
    return this.service.list(universityAuthorizationContext(req), query);
  }
}
