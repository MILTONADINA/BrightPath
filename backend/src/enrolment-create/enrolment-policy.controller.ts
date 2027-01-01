import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { CanonicalParseUUIDPipe } from '../common/validation/canonical-uuid';
import { AcademicDutyGuard } from '../auth/role-grants/academic-duty.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { ENROLMENT_CREATE_CAPABILITY } from './enrolment-grant-scope.helper';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { EnrolmentPolicyService } from './enrolment-policy.service';
import { CreateEnrolmentPolicyDraftDto } from './dto/create-enrolment-policy-draft.dto';
import { PublishEnrolmentPolicyDto } from './dto/publish-enrolment-policy.dto';
import {
  EnrolmentPolicyVersionView,
  PublishedEnrolmentPolicyView,
} from './dto/enrolment-response.dto';
import { guardedSchools } from './enrolment-guarded-schools.helper';

/**
 * School-administrator operations for the enrolment-prerequisite policy
 * (BP-ENROLMENT-CREATE-001). Tenant and actor come from the JWT, never the body.
 * Decided by the caller's current school grant of BP-ENROLMENT-CREATE-001, as
 * the prerequisite and membership writes are, never by a role label
 * (2026-12-11 delegated decision, not owner-signed).
 */
@ApiTags('Enrolment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrolment-prerequisite-policies')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability(ENROLMENT_CREATE_CAPABILITY)
export class EnrolmentPolicyController {
  constructor(private readonly service: EnrolmentPolicyService) {}

  @Get('published')
  @ApiOperation({
    summary: "Read the school's current published prerequisite policy",
  })
  @ApiOkResponse({
    type: PublishedEnrolmentPolicyView,
    description: 'The published version, or a null policy when there is none.',
  })
  @ApiConflictResponse({
    description:
      'Coded refusal: ENROLMENT_SCHOOL_NOT_SINGLE when the grants name several schools.',
  })
  @ProjectResponseOnto(PublishedEnrolmentPolicyView)
  published(@Req() req: AuthenticatedRequest & SchoolCapabilityRequest) {
    return this.service.published(
      requireTenantId(req.user?.tenant_id),
      guardedSchools(req.organizationScope),
    );
  }

  @Post()
  @UseGuards(AcademicDutyGuard)
  @ApiOperation({
    summary:
      'Draft a new enrolment-prerequisite policy version for a school (idempotent by intent_id)',
  })
  @ApiCreatedResponse({
    type: EnrolmentPolicyVersionView,
    description:
      'The draft version. A replay of the same intent_id returns the same draft with no second effect.',
  })
  @ApiConflictResponse({
    description:
      'Coded refusal: ENROLMENT_POLICY_INTENT_REUSED for an intent reused with different content.',
  })
  draft(
    @Body() dto: CreateEnrolmentPolicyDraftDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.draft(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Post(':id/publish')
  @UseGuards(AcademicDutyGuard)
  @ApiOperation({
    summary:
      'Publish a draft enrolment-prerequisite policy; supersedes the previous published version (idempotent by intent_id)',
  })
  @ApiCreatedResponse({
    type: EnrolmentPolicyVersionView,
    description:
      'The published version. Published versions are immutable; a replay of the same intent_id returns the same version.',
  })
  @ApiConflictResponse({
    description:
      'Coded refusal: ENROLMENT_POLICY_NOT_DRAFT, ENROLMENT_POLICY_NOT_PUBLISHABLE or ENROLMENT_POLICY_PUBLISH_INTENT_REUSED.',
  })
  @ApiNotFoundResponse({
    description: 'Policy version not found at this school',
  })
  publish(
    @Param('id', CanonicalParseUUIDPipe) id: string,
    @Body() dto: PublishEnrolmentPolicyDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.publish(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      id,
      dto,
    );
  }
}
