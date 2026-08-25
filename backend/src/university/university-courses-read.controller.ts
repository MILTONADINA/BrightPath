import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiOkResponse,
} from '@nestjs/swagger';
import { UniversityCoursesReadService } from './university-courses-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CourseOfferingsQueryDto,
  CourseRegistrationsQueryDto,
} from './dto/university-courses-read.dto';
import { CourseOfferingPageResponseDto } from './dto/course-offering-response.dto';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { universityAuthorizationContext } from './university-authorization-context.helper';

const TERTIARY_STAFF_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.DEAN,
  UserRole.DEPARTMENT_CHAIR,
  UserRole.SENIOR_LECTURER,
  UserRole.LECTURER,
  UserRole.TEACHER,
] as const;

/**
 * UniversityCoursesReadController — tertiary course-offering and student
 * course-registration reads for the portal. Both project real tenant-scoped
 * data (tenant resolved from the caller's JWT).
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityCoursesReadController {
  constructor(private readonly service: UniversityCoursesReadService) {}

  @Get('course-offerings')
  @Roles(...TERTIARY_STAFF_ROLES)
  @ApiOperation({ summary: 'List university course offerings' })
  @ApiOkResponse({ type: CourseOfferingPageResponseDto })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  listCourseOfferings(
    @Query() query: CourseOfferingsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.listCourseOfferings(
      universityAuthorizationContext(req),
      {
        academicYearId: query.academicYearId,
        semester: query.semester,
        search: query.search,
        page: query.page,
        limit: query.limit,
      },
    );
  }

  @Get('course-registrations')
  @Roles(...TERTIARY_STAFF_ROLES)
  @ApiOperation({ summary: 'List student course registrations' })
  @ApiResponse({
    status: 200,
    description: 'Course registrations for the tenant',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  listCourseRegistrations(
    @Query() query: CourseRegistrationsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.listCourseRegistrations(
      universityAuthorizationContext(req),
      {
        studentId: query.studentId,
        enrollmentId: query.enrollmentId,
      },
    );
  }
}
