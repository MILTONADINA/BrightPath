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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ENROLMENT_POLICY_WRITE_ROLES } from './enrolment-policy-helper';
import { EnrolmentPolicyService } from './enrolment-policy.service';
import { CreateEnrolmentPolicyDraftDto } from './dto/create-enrolment-policy-draft.dto';
import { PublishEnrolmentPolicyDto } from './dto/publish-enrolment-policy.dto';
import { EnrolmentPolicyVersionView } from './dto/enrolment-response.dto';

/**
 * School-administrator operations for the enrolment-prerequisite policy
 * (BP-ENROLMENT-CREATE-001). Tenant and actor come from the JWT, never the body.
 */
@ApiTags('Enrolment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrolment-prerequisite-policies')
@UseGuards(SupabaseGuard, RolesGuard)
export class EnrolmentPolicyController {
  constructor(private readonly service: EnrolmentPolicyService) {}

  @Post()
  @Roles(...ENROLMENT_POLICY_WRITE_ROLES)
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
  @Roles(...ENROLMENT_POLICY_WRITE_ROLES)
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
    @Param('id', new ParseUUIDPipe()) id: string,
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
