import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { AttendanceCommitListService } from './attendance-commit-list.service';
import {
  CommittedSessionsPageDto,
  CommittedSessionsQueryDto,
} from './dto/attendance-commit-list.dto';

/** Feature 31 FR-044: the committed sessions a corrector may open. */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance/commits')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class AttendanceCommitListController {
  constructor(private readonly committed: AttendanceCommitListService) {}

  @Get()
  @SchoolCapability('BP-ATTENDANCE-CORRECT-001')
  @ApiOperation({
    summary:
      'List the committed sessions the caller may correct, newest first (max 100 per page)',
  })
  @ProjectedResponse(CommittedSessionsPageDto, {
    description: 'A cursor page of committed sessions',
  })
  list(
    @Req() req: AuthenticatedRequest & SchoolCapabilityRequest,
    @Query() query: CommittedSessionsQueryDto,
  ) {
    return this.committed.list(
      requestActorId(req),
      requestTenantId(req),
      req.schoolCapabilityGrants ?? [],
      query.limit,
      query.after,
    );
  }
}
