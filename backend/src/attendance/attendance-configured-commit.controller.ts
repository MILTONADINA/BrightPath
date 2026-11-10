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
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { ATTENDANCE_WRITE_ROLES } from './attendance-access';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { CommitConfiguredSessionDto } from './dto/attendance-configured-commit.dto';

/**
 * Commits of configured sessions (BP-ATTENDANCE-COMMIT-001). The commit is the
 * one complete reviewed aggregate for a session; its intent makes retries return
 * the same commit and effect_id.
 */
@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance/configured-sessions')
@UseGuards(SupabaseGuard, RolesGuard)
export class AttendanceConfiguredCommitController {
  constructor(private readonly commits: AttendanceConfiguredCommitService) {}

  @Post(':id/commits')
  @Roles(...ATTENDANCE_WRITE_ROLES)
  @ApiOperation({
    summary:
      'Commit a configured session: every roster learner marked explicitly, idempotent by intent_id',
  })
  @ApiResponse({
    status: 201,
    description: 'Commit recorded (or replayed) with its effect_id',
  })
  @ApiResponse({
    status: 409,
    description:
      'ATTENDANCE_ROSTER_CONFLICT, ATTENDANCE_POLICY_CONFLICT, ATTENDANCE_COMMIT_INCOMPLETE, ATTENDANCE_STATUS_NOT_ENABLED, ATTENDANCE_POLICY_NOT_CONFIGURED, ATTENDANCE_SESSION_COMMITTED or ATTENDANCE_INTENT_CONFLICT',
  })
  commit(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CommitConfiguredSessionDto,
  ) {
    return this.commits.commit(
      requestActorId(req),
      requestTenantId(req),
      req.authorizedRoles ?? req.userRoles ?? [],
      id,
      dto,
    );
  }
}
