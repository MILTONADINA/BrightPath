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
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UniversityResearchAuthorityService } from './university-research-authority.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  ResearchAuthorityStatusDto,
  ResearchAuthorityStatusQueryDto,
} from './dto/university-research-authority.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { ResearchSchoolScopeGuard } from './research-school-scope.guard';

/**
 * UniversityResearchAuthorityController - FR-001 / FR-002. Read-only pending
 * state: which separate authority each dependent action still waits for. The
 * relationship check in the service is the authority; the route has no role list.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchAuthorityController {
  constructor(private readonly service: UniversityResearchAuthorityService) {}

  @Get(':id/authority-status')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({
    summary:
      'Per-action authority verdicts naming the missing decision (supervisor relationship)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: ResearchAuthorityStatusDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  status(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ResearchAuthorityStatusQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.status(
      universityAuthorizationContext(req),
      id,
      query.action,
    );
  }
}
