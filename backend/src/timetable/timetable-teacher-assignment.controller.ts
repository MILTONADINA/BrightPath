import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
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
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  AssignableTeacherPageDto,
  AssignableTeacherQueryDto,
} from './dto/assignable-teachers.dto';
import { AssignTeacherDto } from './dto/assign-teacher.dto';
import { listAssignableTeachers } from './timetable-assignable-teachers.helper';
import { TimetableSchedulesService } from './timetable-schedules.service';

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
  constructor(
    // Not TimetableService: its offset-paged reads are not this list's.
    private readonly schedules: TimetableSchedulesService,
    private readonly prisma: PrismaService,
  ) {}

  // Beside the write on purpose: the class guard and capability are shared.
  @Get('assign-teacher/candidates')
  @ApiOperation({
    summary: 'Who may be assigned at the school of a class section',
  })
  @ProjectedResponse(AssignableTeacherPageDto)
  @ApiNotFoundResponse({ description: 'Class section not found' })
  assignableTeachers(
    @Query() query: AssignableTeacherQueryDto,
    @Req() req: SchoolCapabilityRequest,
  ) {
    return listAssignableTeachers(
      this.prisma,
      requestTenantId(req),
      query,
      requestRoleScope(req),
    );
  }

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
    return this.schedules.assignTeacher(
      requestTenantId(req),
      dto,
      requestRoleScope(req),
    );
  }
}
