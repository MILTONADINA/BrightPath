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
  ApiCreatedResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { STUDENT_COURSE_ENROLLMENT_WRITE_ROLES } from '../academic/student-course-enrollment-policy.roles';
import { requireTenantId } from './grades-require-tenant.helper';
import { PublishEnrollmentDto } from './dto/enrollment-publication.dto';
import { EnrollmentPublicationService } from './enrollment-publication.service';
import { EnrollmentPublicationResponseDto } from './dto/enrollment-publication-response.dto';

/** FR-007: publish a course result so it can enter a GPA projection. */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/enrollments')
@UseGuards(SupabaseGuard, RolesGuard)
export class EnrollmentPublicationController {
  constructor(private readonly publication: EnrollmentPublicationService) {}

  @Post(':enrollmentId/publish')
  @Roles(...STUDENT_COURSE_ENROLLMENT_WRITE_ROLES)
  @ApiOperation({
    summary:
      'Publish a course result (one-way; only published results enter a GPA projection)',
  })
  @ApiParam({ name: 'enrollmentId', format: 'uuid' })
  @ApiCreatedResponse({ type: EnrollmentPublicationResponseDto })
  publish(
    @Param('enrollmentId', ParseUUIDPipe) enrollmentId: string,
    @Body() dto: PublishEnrollmentDto,
    @Req() req: RoleScopedRequest,
  ): Promise<EnrollmentPublicationResponseDto | null> {
    return this.publication.publish(
      requireTenantId(req.user.tenant_id),
      req.user.sub,
      req.authorizedRoles ?? req.userRoles ?? [],
      enrollmentId,
      dto,
    );
  }
}
