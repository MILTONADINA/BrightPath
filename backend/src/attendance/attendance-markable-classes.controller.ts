import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles } from '../auth/roles.decorator';
import { SchoolCapability } from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ATTENDANCE_WRITE_ROLES } from './attendance-access';
import {
  MarkableAttendanceClassesQueryDto,
  MarkableAttendanceClassesResponseDto,
} from './dto/markable-attendance-classes.dto';
import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';
import {
  TeacherGrantReadGuard,
  type TeacherGrantReadRequest,
} from './teacher-grant-read.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';

@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard)
export class AttendanceMarkableClassesController {
  constructor(private readonly markable: AttendanceMarkableClassesService) {}

  @Get('markable-classes')
  @UseGuards(TeacherGrantReadGuard)
  @SchoolCapability('BP-ATTENDANCE-CAPTURE-001')
  @Roles(...ATTENDANCE_WRITE_ROLES)
  @ApiOperation({
    summary: 'List class IDs the authenticated caller may mark for attendance',
  })
  @ApiOkResponse({ type: MarkableAttendanceClassesResponseDto })
  async findMarkableClasses(
    @Req() req: AuthenticatedRequest,
    @Query() query: MarkableAttendanceClassesQueryDto,
  ) {
    const actorId = requireActorId(req.user?.sub);
    const tenantId = requireTenantId(req.user.tenant_id ?? req.tenantId);
    // A grant-only caller (FR-002) lists its own cohorts; a labelled caller
    // keeps the role-row answer.
    const result = (req as TeacherGrantReadRequest).teacherGrantSchools
      ? await this.markable.findAssignedPage(
          actorId,
          tenantId,
          query.page,
          query.limit,
          query.cursor,
        )
      : await this.markable.findPage(
          actorId,
          tenantId,
          req.authorizedRoles ?? req.userRoles ?? [],
          query.page,
          query.limit,
          query.cursor,
        );
    return { success: true as const, ...result };
  }
}
