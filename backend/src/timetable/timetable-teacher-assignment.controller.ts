import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { requestRoleScope, requestTenantId } from '../common/request-identity';
import { AssignTeacherDto } from './dto/timetable.dto';
import { TimetableService } from './timetable.service';

/**
 * Grant-rewire review F4 (OWNER-GRANT-001): assigning a subject teacher
 * (class_subjects.teacher_id) widens the teacher-assigned cohort, so it is
 * admitted by the role-grant store (BP-ACADEMIC-ASSIGNMENT-001) and confined
 * to the granted leaf schools, never by a user_roles label.
 */
@ApiTags('Timetables')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('timetables')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-ASSIGNMENT-001')
export class TimetableTeacherAssignmentController {
  constructor(private readonly timetableService: TimetableService) {}

  @Post('assign-teacher')
  @ApiOperation({
    summary: 'Assign a teacher to a subject and class of a granted school',
    // INV-CONTRACT-032: keep the released operationId (generated clients name methods from it)
    operationId: 'TimetableEntriesController_assignTeacher',
  })
  @ApiResponse({ status: 201, description: 'Teacher assigned' })
  assignTeacher(
    @Body() dto: AssignTeacherDto,
    @Req() req: SchoolCapabilityRequest,
  ) {
    return this.timetableService.assignTeacher(
      requestTenantId(req),
      dto,
      requestRoleScope(req),
    );
  }
}
