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
} from '@nestjs/swagger';
import { GradesEnrollmentsService } from './grades-enrollments.service';
import { GradesCreateEnrollmentDto } from './dto/create-enrollment.dto';
import { GradesUpdateEnrollmentDto } from './dto/update-enrollment.dto';
import { TermFilterQueryDto } from './dto/term-filter-query.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

const READ_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.PARENT,
  UserRole.STUDENT,
] as const;

const WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.REGISTRAR,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;

/** Student course enrollments for the tertiary Course Credits surface. */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesEnrollmentsController {
  constructor(private readonly service: GradesEnrollmentsService) {}

  @Get('students/:studentId/enrollments')
  @Roles(...READ_ROLES)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: "List a student's course enrollments" })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  listEnrollments(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: TermFilterQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.listEnrollments(req.user.sub, studentId, query.termId);
  }

  @Post('students/:studentId/enrollments')
  @Roles(...WRITE_ROLES)
  @ApiOperation({ summary: 'Enrol a student in a course' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  createEnrollment(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: GradesCreateEnrollmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.createEnrollment(req.user.sub, studentId, dto);
  }

  @Patch('enrollments/:enrollmentId')
  @Roles(...WRITE_ROLES)
  @ApiOperation({ summary: "Update a course enrollment's grade" })
  @ApiParam({ name: 'enrollmentId', format: 'uuid' })
  updateEnrollment(
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Body() dto: GradesUpdateEnrollmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.updateEnrollment(req.user.sub, enrollmentId, dto);
  }
}
