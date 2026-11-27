import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { GradesEnrollmentsService } from './grades-enrollments.service';
import { GradesCreateEnrollmentDto } from './dto/create-enrollment.dto';
import { GradesUpdateEnrollmentDto } from './dto/update-enrollment.dto';
import { GradesEnrollmentsQueryDto } from './dto/capped-list-query.dto';
import { GradesEnrollmentsPageDto } from './dto/capped-list-response.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import {
  STUDENT_COURSE_ENROLLMENT_READ_ROLES,
  STUDENT_COURSE_ENROLLMENT_WRITE_ROLES,
} from '../academic/student-course-enrollment-policy.roles';

/** Student course enrollments for the tertiary Course Credits surface. */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesEnrollmentsController {
  constructor(private readonly service: GradesEnrollmentsService) {}

  @Get('students/:studentId/enrollments')
  @Roles(...STUDENT_COURSE_ENROLLMENT_READ_ROLES)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: "List a student's course enrollments" })
  @ApiResponse({ status: 200, type: GradesEnrollmentsPageDto })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  listEnrollments(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: GradesEnrollmentsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.listEnrollments(
      req.user.sub,
      studentId,
      query.termId,
      req.authorizedRoles ?? req.userRoles,
      query,
    );
  }

  @Post('students/:studentId/enrollments')
  @Roles(...STUDENT_COURSE_ENROLLMENT_WRITE_ROLES)
  @ApiOperation({ summary: 'Enrol a student in a course' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  createEnrollment(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: GradesCreateEnrollmentDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createEnrollment(
      req.user.sub,
      studentId,
      dto,
      req.authorizedRoles ?? req.userRoles,
    );
  }

  @Patch('enrollments/:enrollmentId')
  @Roles(...STUDENT_COURSE_ENROLLMENT_WRITE_ROLES)
  @ApiOperation({ summary: "Update a course enrollment's grade" })
  @ApiParam({ name: 'enrollmentId', format: 'uuid' })
  updateEnrollment(
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Body() dto: GradesUpdateEnrollmentDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.updateEnrollment(
      req.user.sub,
      enrollmentId,
      dto,
      req.authorizedRoles ?? req.userRoles,
    );
  }
}
