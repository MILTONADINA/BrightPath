import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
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
  PublishedPrerequisiteKindsQueryDto,
  PublishedPrerequisiteKindsView,
} from './dto/enrolment-prerequisite-reads.dto';
import { EnrolmentPrerequisiteKindReadsService } from './enrolment-prerequisite-kind-reads.service';

/** GET the published prerequisite kinds (FR-021): guarded as the policy writes are. */
@ApiTags('Enrolment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrolment-prerequisite-policies')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability(ENROLMENT_CREATE_CAPABILITY)
export class EnrolmentPrerequisiteKindReadsController {
  constructor(
    private readonly service: EnrolmentPrerequisiteKindReadsService,
  ) {}

  @Get('published-kinds')
  @ApiOperation({
    summary:
      'Read the prerequisite kinds of the school’s published enrolment-prerequisite policy',
  })
  @ProjectedResponse(PublishedPrerequisiteKindsView)
  @ApiConflictResponse({
    description: 'Coded refusal: ENROLMENT_PREREQUISITE_NOT_CONFIGURED.',
  })
  @ApiUnprocessableEntityResponse({
    description:
      'Coded refusal: ENROLMENT_SCHOOL_AMBIGUOUS when the caller’s grants cover more than one school.',
  })
  published(
    // Read by the validation pipe only: any supplied field is refused.
    @Query() _query: PublishedPrerequisiteKindsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.published(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
    );
  }
}
