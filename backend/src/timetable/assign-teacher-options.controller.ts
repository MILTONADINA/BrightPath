/**
 * Feature 31 FR-047: the choices for POST /timetables/assign-teacher, admitted
 * by the same school capability grant as that write.
 */
import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestRoleScope, requestTenantId } from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  listAssignableSections,
  listAssignableSubjects,
  listAssignableTeachers,
  listClassSubjectAssignments,
} from './assign-teacher-options.helper';
import {
  AssignableSectionPageDto,
  AssignableSubjectPageDto,
  AssignableTeacherPageDto,
  AssignOptionsQueryDto,
  AssignTeacherChoicesQueryDto,
  ClassSubjectAssignmentPageDto,
} from './dto/assign-teacher-options.dto';

@ApiTags('Timetables')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('timetables/assign-teacher/options')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-ASSIGNMENT-001')
export class AssignTeacherOptionsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('class-sections')
  @ApiOperation({ summary: 'Current class sections of the granted schools' })
  @ProjectedResponse(AssignableSectionPageDto)
  classSections(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: AssignOptionsQueryDto,
  ) {
    return listAssignableSections(
      this.prisma,
      requestTenantId(req),
      requestRoleScope(req),
      query.after,
    );
  }

  @Get('subjects')
  @ApiOperation({ summary: 'Subjects the assignment accepts' })
  @ProjectedResponse(AssignableSubjectPageDto)
  subjects(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: AssignOptionsQueryDto,
  ) {
    return listAssignableSubjects(
      this.prisma,
      requestTenantId(req),
      requestRoleScope(req),
      query.after,
    );
  }

  @Get('teachers')
  @ApiOperation({ summary: "Staff of one class section's school" })
  @ProjectedResponse(AssignableTeacherPageDto)
  teachers(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: AssignTeacherChoicesQueryDto,
  ) {
    return listAssignableTeachers(
      this.prisma,
      requestTenantId(req),
      requestRoleScope(req),
      query.class_section_id,
      query.after,
    );
  }

  @Get('assignments')
  @ApiOperation({ summary: 'The current teacher of each class subject' })
  @ProjectedResponse(ClassSubjectAssignmentPageDto)
  assignments(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: AssignOptionsQueryDto,
  ) {
    return listClassSubjectAssignments(
      this.prisma,
      requestTenantId(req),
      requestRoleScope(req),
      query.after,
    );
  }
}
