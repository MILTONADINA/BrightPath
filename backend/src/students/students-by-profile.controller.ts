import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  Controller,
  Get,
  Param,
  Request,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { StudentsService } from './students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  ApiBadRequestParams,
  ApiForbiddenRole,
} from '../common/decorators/api-student-scope-responses.decorator';

@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class StudentsByProfileController {
  constructor(private readonly studentsService: StudentsService) {}

  @Get('by-profile/:profileId')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get student record by user profile ID' })
  @ApiResponse({
    status: 200,
    description:
      'Student record, or null when the profile has no student record visible to the caller',
  })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiBadRequestParams()
  @ApiForbiddenRole()
  getByProfile(
    @Param('profileId', ParseUUIDPipe) profileId: string,
    @Request() req: RoleScopedRequest,
  ) {
    // PARENT/STUDENT callers must be linked to (or be) the resolved student.
    // The route param is profileId (not studentId) so ParentChildGuard can't
    // run — the service validates linkage post-fetch via the caller's
    // userId + route-authorized roles (validateParentChildAccess: STUDENT
    // self-read, PARENT guardian link, matching staff short-circuit).
    return this.studentsService.getByProfile(
      profileId,
      requireTenantId(req.user?.tenant_id),
      {
        userId: requireActorId(req.user?.sub),
        roles: req.authorizedRoles ?? [],
        organizationScope: req.organizationScope,
        authorizedRoleRows: req.authorizedRoleRows,
      },
    );
  }

  @Get('by-profile/:profileId/with-enrollments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  @ApiOperation({
    summary: 'Get student record with enrollments by profile ID',
  })
  @ApiResponse({
    status: 200,
    description:
      'Student record with enrollments, or null when the profile has no student record visible to the caller',
  })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiBadRequestParams()
  @ApiForbiddenRole()
  getByProfileWithEnrollments(
    @Param('profileId', ParseUUIDPipe) profileId: string,
    @Request() req: RoleScopedRequest,
  ) {
    return this.studentsService.getByProfileWithEnrollments(
      profileId,
      requireTenantId(req.user?.tenant_id),
      {
        userId: requireActorId(req.user?.sub),
        roles: req.authorizedRoles ?? [],
        organizationScope: req.organizationScope,
        authorizedRoleRows: req.authorizedRoleRows,
      },
    );
  }

  @Get('by-profile/:profileId/id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get student ID by profile ID' })
  @ApiResponse({
    status: 200,
    description:
      'Student id, or null when the profile has no student record visible to the caller',
  })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiBadRequestParams()
  @ApiForbiddenRole()
  getStudentIdByProfile(
    @Param('profileId', ParseUUIDPipe) profileId: string,
    @Request() req: RoleScopedRequest,
  ) {
    // Forward the caller context so the service's parent-child linkage check
    // runs (matching the two sibling handlers above). Without it,
    // enforceParentChildAccess is a no-op (caller undefined) and a PARENT/
    // STUDENT could resolve any in-tenant student's record id by profileId.
    return this.studentsService.getStudentIdByProfile(
      profileId,
      requireTenantId(req.user?.tenant_id),
      {
        userId: requireActorId(req.user?.sub),
        roles: req.authorizedRoles ?? [],
        organizationScope: req.organizationScope,
        authorizedRoleRows: req.authorizedRoleRows,
      },
    );
  }
}
