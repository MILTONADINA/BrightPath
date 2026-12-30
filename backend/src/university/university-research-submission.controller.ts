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
import { UniversityResearchSubmissionService } from './university-research-submission.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SubmitThesisDto } from './dto/university-research-submission.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { ResearchSchoolScopeGuard } from './research-school-scope.guard';
import { UniversityResearchThesisSubmissionView } from './dto/university-research-examination-response.dto';

/**
 * UniversityResearchSubmissionController - FR-011 / US-77.6. The enrolled student
 * submits one idempotent exact-bytes thesis version. Authentication is required;
 * the student relationship is checked by the service from the JWT subject.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchSubmissionController {
  constructor(private readonly service: UniversityResearchSubmissionService) {}

  @Post(':id/submissions')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard)
  @ApiOperation({
    summary:
      'Submit one idempotent exact-bytes thesis version (enrolled student)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchThesisSubmissionView,
    description: 'Version created or replayed, with its version-bound receipt',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({
    status: 403,
    description: 'RESEARCH.AUTHORITY.MISSING (not the enrolled student)',
  })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitThesisDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.submit(universityAuthorizationContext(req), id, dto);
  }
}
