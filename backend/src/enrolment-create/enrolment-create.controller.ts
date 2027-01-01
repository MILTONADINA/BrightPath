import { AcademicDutyGuard } from '../auth/role-grants/academic-duty.guard';
import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { ENROLMENT_CREATE_CAPABILITY } from './enrolment-grant-scope.helper';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { EnrolmentCreateService } from './enrolment-create.service';
import { CreateEnrolmentMembershipDto } from './dto/create-enrolment-membership.dto';
import { EnrolmentMembershipView } from './dto/enrolment-response.dto';

/**
 * POST /enrolment-memberships (BP-ENROLMENT-CREATE-001). Tenant and actor are
 * derived from the authenticated request, never from the body.
 */
@ApiTags('Enrolment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrolment-memberships')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability(ENROLMENT_CREATE_CAPABILITY)
export class EnrolmentCreateController {
  constructor(private readonly service: EnrolmentCreateService) {}

  @Post()
  @UseGuards(AcademicDutyGuard)
  @ApiOperation({
    summary:
      'Create one learner-school-period-cohort membership from an authorized prerequisite (idempotent by intent_id)',
  })
  @ApiCreatedResponse({
    type: EnrolmentMembershipView,
    description:
      'The membership. A replay of the same intent_id returns the same membership with no second effect.',
  })
  @ApiConflictResponse({
    description:
      'Coded refusal: ENROLMENT_PREREQUISITE_NOT_CONFIGURED, ENROLMENT_PREREQUISITE_NOT_AUTHORIZED, ENROLMENT_DUPLICATE_ACTIVE, ENROLMENT_COHORT_NOT_CURRENT, ENROLMENT_COHORT_FULL, ENROLMENT_SECTION_FULL, ENROLMENT_INTENT_REUSED or ENROLMENT_CONFLICT',
  })
  @ApiNotFoundResponse({
    description: 'Learner or cohort version not found at this school',
  })
  @ApiUnprocessableEntityResponse({
    description:
      'ENROLMENT_APPLICATION_DECISION_REQUIRED: the prerequisite is a submitted or scored application; the decision, offer and acceptance transitions come first (FR-022)',
  })
  create(
    @Body() dto: CreateEnrolmentMembershipDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.create(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
      req.user?.sessionId ?? null,
    );
  }
}
