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
import { UniversityResearchAccessService } from './university-research-access.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  ResearchAccessQueryDto,
  ResearchAccessResultDto,
} from './dto/university-research-access.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';

/**
 * UniversityResearchAccessController - FR-022. The role list is only a coarse gate
 * for the route; the relationship check in the service is the authority.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchAccessController {
  constructor(private readonly service: UniversityResearchAccessService) {}

  @Get(':id')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
    UserRole.REGISTRAR,
    UserRole.HOD,
    UserRole.SENIOR_LECTURER,
    UserRole.LECTURER,
  )
  @ApiOperation({
    summary:
      'Read a research project for one purpose, if the caller holds that relationship',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Project summary for the purpose',
    type: ResearchAccessResultDto,
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  readProject(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ResearchAccessQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.readProject(
      universityAuthorizationContext(req),
      id,
      query.purpose,
    );
  }
}
