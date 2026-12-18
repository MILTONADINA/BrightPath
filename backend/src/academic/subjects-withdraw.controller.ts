import {
  Controller,
  Post,
  Body,
  Param,
  HttpCode,
  NotFoundException,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiPropertyOptional,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { STUDENT_COURSE_ENROLLMENT_WRITE_ROLES } from './student-course-enrollment-policy.roles';
import { assertStudentCourseEnrollmentScope } from './student-course-enrollment-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';

export class WithdrawCourseEnrollmentDto {
  @ApiPropertyOptional({ maxLength: 500 })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  reason?: string;
}

/**
 * Subjects Withdraw Controller
 *
 * Soft-withdraw a student from a course (keeps the row for history; sets status
 * to `withdrawn`). Distinct from the hard DELETE on SubjectsEnrollmentsController.
 * Split into its own file to keep both controllers under the 150-line limit.
 */
@ApiTags('Subjects')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic/subjects')
@UseGuards(SupabaseGuard, RolesGuard)
export class SubjectsWithdrawController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('enrollments/:enrollmentId/withdraw')
  @HttpCode(200)
  @Roles(...STUDENT_COURSE_ENROLLMENT_WRITE_ROLES)
  @ApiOperation({ summary: 'Withdraw a student from a course (soft)' })
  @ApiParam({ name: 'enrollmentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Student withdrawn from course' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden — admin or teacher only',
  })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  async withdraw(
    @Request() req: AuthenticatedRequest,
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Body() _dto: WithdrawCourseEnrollmentDto,
  ) {
    // tenant_id is the caller's JWT tenant — a caller must not be able to
    // withdraw another tenant's enrollment by passing a foreign id.
    const tenantId = requireTenantId(req.user?.tenant_id);
    await assertStudentCourseEnrollmentScope(
      this.prisma,
      tenantId,
      req.user.sub,
      enrollmentId,
      STUDENT_COURSE_ENROLLMENT_WRITE_ROLES,
    );
    const existing = await this.prisma.student_course_enrollments.findFirst({
      where: { id: enrollmentId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Course enrollment not found');
    }
    return this.prisma.student_course_enrollments.update({
      where: { id: enrollmentId, tenant_id: tenantId },
      data: { status: 'withdrawn', updated_at: new Date() },
    });
  }
}
