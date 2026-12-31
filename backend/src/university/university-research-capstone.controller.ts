import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { UniversityResearchCapstoneService } from './university-research-capstone.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ResearchCapstoneStatusDto } from './dto/university-research-capstone.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { ResearchSchoolScopeGuard } from './research-school-scope.guard';

/**
 * UniversityResearchCapstoneController - FR-020 / FR-021 / US-77.12. Read-only
 * capstone status. The relationship check in the service is the authority; the
 * route has no role list.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchCapstoneController {
  constructor(private readonly service: UniversityResearchCapstoneService) {}

  @Get(':id/capstone')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({
    summary:
      'Capstone progression, rule and authority verdict and award contribution (supervisor relationship)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: ResearchCapstoneStatusDto })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  status(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.status(universityAuthorizationContext(req), id);
  }
}
