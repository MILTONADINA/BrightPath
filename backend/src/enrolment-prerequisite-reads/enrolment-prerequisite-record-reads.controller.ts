import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import { ENROLMENT_CREATE_CAPABILITY } from '../enrolment-create/enrolment-grant-scope.helper';
import {
  EnrolmentPrerequisiteRecordPageView,
  ListEnrolmentPrerequisiteRecordsQueryDto,
} from './dto/enrolment-prerequisite-reads.dto';
import { EnrolmentPrerequisiteRecordReadsService } from './enrolment-prerequisite-record-reads.service';

/** GET /enrolment-prerequisites (FR-021): guarded exactly as the POST is. */
@ApiTags('Enrolment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrolment-prerequisites')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability(ENROLMENT_CREATE_CAPABILITY)
export class EnrolmentPrerequisiteRecordReadsController {
  constructor(
    private readonly service: EnrolmentPrerequisiteRecordReadsService,
  ) {}

  @Get()
  @ApiOperation({
    summary:
      'List a learner’s unused prerequisite records at a school that enrolment would accept now (keyset, at most 100)',
  })
  @ProjectedResponse(EnrolmentPrerequisiteRecordPageView)
  @ApiConflictResponse({
    description:
      'Coded refusal: ENROLMENT_PREREQUISITE_NOT_CONFIGURED, or ENROLMENT_PREREQUISITE_NOT_AUTHORIZED when the learner status permits no membership.',
  })
  @ApiNotFoundResponse({ description: 'Learner not found at this school' })
  @ApiUnprocessableEntityResponse({
    description:
      'Coded refusal: ENROLMENT_APPLICATION_DECISION_REQUIRED when no published kind is a decision; ENROLMENT_SCHOOL_AMBIGUOUS when the caller’s grants cover more than one school.',
  })
  list(
    @Query() query: ListEnrolmentPrerequisiteRecordsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.list(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      query,
    );
  }
}
