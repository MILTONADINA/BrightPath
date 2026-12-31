import {
  Body,
  Controller,
  Get,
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
import { ProjectedResponse } from '../common/validation/response-projection';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  RecordSupervisorConflictDto,
  SupervisorConflictListView,
  SupervisorConflictView,
} from './dto/university-research-supervisor-records.dto';
import { researchAuthorityContext } from './research-impersonation.helper';
import { SUPERVISOR_CONFLICT_RECORD } from './research-staff-records.capabilities';
import { UniversityResearchConflictsService } from './university-research-conflicts.service';

/**
 * Feature 77 FR-027. No route declares a role: the only door is the stored
 * school grant (feature 30 FR-072c).
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchConflictsController {
  constructor(private readonly service: UniversityResearchConflictsService) {}

  @AdmitsSchoolGrant(SUPERVISOR_CONFLICT_RECORD)
  @Post('staff/:staffId/conflicts')
  @ApiOperation({ summary: 'Declare a supervisor conflict of interest' })
  @ApiParam({ name: 'staffId', format: 'uuid' })
  @ProjectedResponse(SupervisorConflictView, {
    created: true,
    description: '',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'No school grant' })
  @ApiResponse({ status: 404, description: 'Staff member or person not found' })
  @ApiResponse({
    status: 409,
    description: 'RESEARCH.INTENT.CONFLICT, RESEARCH.CAPACITY.EXCEEDED',
  })
  record(
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Body() dto: RecordSupervisorConflictDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.record(
      researchAuthorityContext(req),
      staffId,
      dto.person_id,
    );
  }

  @AdmitsSchoolGrant(SUPERVISOR_CONFLICT_RECORD)
  @Get('staff/:staffId/conflicts')
  @ApiOperation({ summary: 'Declarations of one staff record (at most 100)' })
  @ApiParam({ name: 'staffId', format: 'uuid' })
  @ProjectedResponse(SupervisorConflictListView, { description: '' })
  @ApiResponse({ status: 403, description: 'No school grant' })
  @ApiResponse({ status: 404, description: 'Staff member not found' })
  list(
    @Param('staffId', ParseUUIDPipe) staffId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.list(researchAuthorityContext(req), staffId);
  }
}
