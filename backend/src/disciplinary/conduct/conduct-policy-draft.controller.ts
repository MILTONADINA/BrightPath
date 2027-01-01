import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { AdmitsSchoolGrant } from '../../auth/role-grants/school-grant-door.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ActingSchoolNarrowGuard } from '../../common/guards/acting-school-narrow.guard';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { requestGrantPrincipalId } from '../../common/request-identity';
import { requireTenantId } from '../../common/require-tenant-id';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import { CreateConductPolicyVersionDto } from '../dto/conduct-appeal.dto';
import { ConductPolicyVersionResponseView } from '../dto/conduct-response.dto';
import type { ConductActor } from './conduct-live-approver.helper';
import {
  ConductPolicyDraftListQueryDto,
  ConductPolicyDraftPageDto,
  ConductPolicyDraftReceiptDto,
  PublishConductPolicyDraftDto,
} from './conduct-policy-draft.dto';
import { conductPolicyReplayView } from './conduct-policy-draft.replay';
import { ConductPolicyDraftService } from './conduct-policy-draft.service';
import { POLICY_PUBLISH } from './conduct-policy-publisher.helper';
import {
  CONDUCT_MUTATION_THROTTLE,
  CONDUCT_READ_THROTTLE,
} from './conduct-throttle';

/** The school named must be the acting one; any other is not found. */
function actorAt(req: RoleScopedRequest, school: string): ConductActor {
  if (!req.organizationScope?.organizationIds.includes(school.toLowerCase()))
    throw new NotFoundException('Organization not found');
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    principalId: requestGrantPrincipalId(req),
    sessionId: req.user?.sessionId ?? null,
    mfaVerified: false,
    impersonated: false,
  };
}

/**
 * Feature 60 FR-025: a stored holder of conduct.policy.publish drafts, another
 * publishes. No role label is declared, so none admits.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({ status: 401, description: 'Authenticated principal required' })
@ApiResponse({ status: 403, description: 'No live school grant' })
@ApiResponse({ status: 404, description: 'Not found at the acting school' })
@ApiResponse({ status: 409, description: 'Stale version or reused intent' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard, ActingSchoolNarrowGuard)
export class ConductPolicyDraftController {
  constructor(private readonly drafts: ConductPolicyDraftService) {}

  @Post('conduct-policy-drafts')
  @AdmitsSchoolGrant(POLICY_PUBLISH)
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ReplayedThrough(conductPolicyReplayView)
  @ProjectResponseOnto(ConductPolicyDraftReceiptDto)
  @ApiOperation({ summary: 'Draft a conduct policy for a second person' })
  @ApiResponse({ status: 201, type: ConductPolicyDraftReceiptDto })
  draft(
    @Body() dto: CreateConductPolicyVersionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.drafts.draft(actorAt(req, dto.organization_id), dto);
  }

  @Get('conduct-policy-drafts')
  @AdmitsSchoolGrant(POLICY_PUBLISH)
  @Throttle(CONDUCT_READ_THROTTLE)
  @ProjectResponseOnto(ConductPolicyDraftPageDto)
  @ApiOperation({ summary: 'List the conduct policy drafts of a school' })
  @ApiResponse({ status: 200, type: ConductPolicyDraftPageDto })
  list(
    @Query() query: ConductPolicyDraftListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.drafts.list(actorAt(req, query.organization_id), query);
  }

  @Post('conduct-policy-versions')
  @AdmitsSchoolGrant(POLICY_PUBLISH)
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ReplayedThrough(conductPolicyReplayView)
  @ApiOperation({
    summary: 'Publish another person’s newest conduct policy draft',
  })
  @ApiResponse({ status: 201, type: ConductPolicyVersionResponseView })
  publish(
    @Body() dto: PublishConductPolicyDraftDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.drafts.publish(actorAt(req, dto.organization_id), dto);
  }
}
