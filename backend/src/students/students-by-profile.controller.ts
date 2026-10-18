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
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { StudentsService } from './students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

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
  getByProfile(
    @Param('profileId', ParseUUIDPipe) profileId: string,
    @Request() req: AuthenticatedRequest,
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
      },
    );
  }

  @Get('by-profile/:profileId/with-enrollments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  @ApiOperation({
    summary: 'Get student record with enrollments by profile ID',
  })
  getByProfileWithEnrollments(
    @Param('profileId', ParseUUIDPipe) profileId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.studentsService.getByProfileWithEnrollments(
      profileId,
      requireTenantId(req.user?.tenant_id),
      {
        userId: requireActorId(req.user?.sub),
        roles: req.authorizedRoles ?? [],
      },
    );
  }

  @Get('by-profile/:profileId/id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get student ID by profile ID' })
  getStudentIdByProfile(
    @Param('profileId', ParseUUIDPipe) profileId: string,
    @Request() req: AuthenticatedRequest,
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
      },
    );
  }
}
