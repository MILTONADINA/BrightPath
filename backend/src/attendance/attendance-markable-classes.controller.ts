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
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  MarkableAttendanceClassesQueryDto,
  MarkableAttendanceClassesResponseDto,
} from './dto/markable-attendance-classes.dto';
import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { ReleaseJourney } from '../common/guards/release-evidence-admission.helper';
import { JOURNEY_ATTENDANCE_001 } from '../common/guards/release-journey.registry';

@ApiTags('Attendance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('attendance')
@ReleaseJourney(JOURNEY_ATTENDANCE_001)
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class AttendanceMarkableClassesController {
  constructor(private readonly markable: AttendanceMarkableClassesService) {}

  @Get('markable-classes')
  @SchoolCapability('BP-ATTENDANCE-COMMIT-001')
  @ApiOperation({
    summary: 'List the classes the authenticated caller may mark for attendance',
  })
  @ApiOkResponse({ type: MarkableAttendanceClassesResponseDto })
  async findMarkableClasses(
    @Req() req: AuthenticatedRequest & SchoolCapabilityRequest,
    @Query() query: MarkableAttendanceClassesQueryDto,
  ) {
    const result = await this.markable.findPage(
      requestActorId(req),
      requestTenantId(req),
      req.schoolCapabilityGrants ?? [],
      query.page,
      query.limit,
      query.cursor,
    );
    return { success: true as const, ...result };
  }
}
