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
import { UniversityResearchCorrectionService } from './university-research-correction.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ResubmitCorrectionDto } from './dto/university-research-correction.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { ResearchSchoolScopeGuard } from './research-school-scope.guard';
import { UniversityResearchCorrectionCycleView } from './dto/university-research-examination-response.dto';

/**
 * UniversityResearchCorrectionController - FR-015 / US-77.8. The enrolled student
 * resubmits corrections against the examined version. Authentication is required;
 * the student relationship and the version base are checked by the service.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchCorrectionController {
  constructor(private readonly service: UniversityResearchCorrectionService) {}

  @Post(':id/corrections')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({
    summary:
      'Resubmit corrections against the examined version (enrolled student)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchCorrectionCycleView,
    description: 'Correction cycle created or replayed',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({
    status: 403,
    description: 'RESEARCH.AUTHORITY.MISSING (not the enrolled student)',
  })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({
    status: 409,
    description: 'RESEARCH.VERSION.CONFLICT or RESEARCH.INTENT.CONFLICT',
  })
  resubmit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResubmitCorrectionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.resubmit(universityAuthorizationContext(req), id, dto);
  }
}
