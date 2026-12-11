import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import {
  ApiConflictState,
  ApiSchoolScopeNotFound,
} from '../common/decorators/api-student-scope-responses.decorator';
import { EnrollmentsService } from './enrollments.service';
import { EnrollmentWriteScopeGuard } from './enrollment-write-scope.guard';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { mutationIdentity } from './enrollment-mutation-identity';

/**
 * Class enrolment (BP-ENROLMENT-CREATE-001). Admitted by the role-grant store
 * (OWNER-GRANT-001; the school administrator holds it), never by a user_roles
 * label (CLAUDE.md rule 10, INV-AUTHZ-046). The student_enrollments row it
 * writes is the roster attendance, timetable and report cards read (delegated
 * decision 2026-12-11, see the PR). SchoolCapabilityGuard runs first and sets
 * the granted schools; EnrollmentWriteScopeGuard then refuses a student or
 * class section outside them (404, no existence leak).
 */
@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard, EnrollmentWriteScopeGuard)
@SchoolCapability('BP-ENROLMENT-CREATE-001')
export class EnrollmentCreateController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new enrollment',
    // INV-CONTRACT-032: keep the released operationId (generated clients name methods from it)
    operationId: 'EnrollmentsMutationsController_create',
  })
  @ApiResponse({ status: 201, description: 'Enrollment created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiSchoolScopeNotFound('Referenced record')
  @ApiConflictState()
  async create(@Body() body: CreateEnrollmentDto, @Req() req: Request) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.enrollmentsService.create({ ...body, tenant_id }, actorId);
  }
}
