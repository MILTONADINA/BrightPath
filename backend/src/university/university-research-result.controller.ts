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
import { UniversityResearchResultService } from './university-research-result.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { IssueResearchResultDto } from './dto/university-research-result.dto';
import { researchAuthorityContext } from './research-impersonation.helper';
import { UniversityResearchResultView } from './dto/university-research-examination-response.dto';

/**
 * Who may reach the route: academic staff who can sit on a graduate board. The
 * list admits and nothing more; it is what makes RolesGuard read the caller's
 * live school rows, which the service needs before it asks for the capability.
 */
const BOARD_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.DEAN,
  UserRole.ASSOCIATE_DEAN,
  UserRole.DEPARTMENT_CHAIR,
  UserRole.HOD,
  UserRole.PROGRAM_COORDINATOR,
  UserRole.PROFESSOR,
  UserRole.ASSOCIATE_PROFESSOR,
  UserRole.SENIOR_LECTURER,
  UserRole.LECTURER,
] as const;

/**
 * UniversityResearchResultController - FR-016 / US-77.9. The graduate board
 * issues an immutable, reasoned research result. Authentication is required;
 * authority is the research.result.issue capability, checked by the service
 * (role labels grant nothing). Approval alone never grants an award.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchResultController {
  constructor(private readonly service: UniversityResearchResultService) {}

  @Post(':id/results')
  @Roles(...BOARD_ROLES)
  @ApiOperation({
    summary:
      'Issue an immutable, source-bound research result (graduate board)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchResultView,
    description:
      'Result version recorded; the award stays pending unless the graduation rule consumes it',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or a reason has no source',
  })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({
    status: 409,
    description:
      'RESEARCH.OUTCOME.NOT_ISSUED, RESEARCH.REVIEW.REASON_REQUIRED, RESEARCH.INTENT.CONFLICT',
  })
  issue(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: IssueResearchResultDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.issue(researchAuthorityContext(req), id, dto);
  }
}
