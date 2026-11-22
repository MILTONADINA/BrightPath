import {
  Body,
  Inject,
  Optional,
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { assertRequirementAdmitted } from './identity-requirement-gate';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';
import {
  InvitationIssueGate,
  InvitationRevokeGate,
} from './identity-invitation-gates.guard';
import { IdentityInvitationsService } from './identity-invitations.service';
import type { InvitationIssueContext } from './identity-invitation-issue.helper';
import {
  IdentityInvitationAcceptDto,
  IdentityInvitationIssueDto,
  IdentityInvitationIssuedDto,
  IdentityInvitationRevokeDto,
  IdentityInvitationAcceptedDto,
} from './dto/identity-invitation.dto';

/**
 * Feature 21 invitations (US-21.2, US-21.3). Order on every route: release
 * gate (FR-005), then the role-grant capability at the named school
 * (OWNER-GRANT-001 Option A; never a user_roles label), then the
 * purpose-bound fresh re-authentication for authority-widening or revoking
 * operations (FR-025, RecentReauthGuard), before any domain read.
 */
@ApiTags('Identity')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({
  description: 'Operation disabled or not found (uniform)',
})
@Controller('identity/invitations')
@UseGuards(SupabaseGuard, RolesGuard)
export class IdentityInvitationsController {
  constructor(
    private readonly invitations: IdentityInvitationsService,
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @SkipRoles() // Authority is the role grant, checked by SchoolCapabilityGuard.
  @SchoolCapability('BP-INVITATION-ISSUE-001')
  @UseGuards(InvitationIssueGate, SchoolCapabilityGuard, RecentReauthGuard)
  @ApiOperation({ summary: 'Issue one hashed, scope-bound pending invitation' })
  @ApiCreatedResponse({ type: IdentityInvitationIssuedDto })
  issue(
    @Body() body: IdentityInvitationIssueDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.invitations.issue(issuerContext(req), body);
  }

  @Post('accept')
  @HttpCode(HttpStatus.OK)
  @SkipRoles() // The invitee holds no role yet; the hash-bound secret is the authority.
  @ApiOperation({
    summary: 'Accept one pending invitation once (generic refusal)',
  })
  @ApiOkResponse({ type: IdentityInvitationAcceptedDto })
  accept(
    @Body() body: IdentityInvitationAcceptDto,
    @Req() req: RoleScopedRequest,
  ): Promise<IdentityInvitationAcceptedDto> {
    assertRequirementAdmitted(
      'BP-INVITATION-ACCEPT-001',
      this.release.admitted,
      this.release.cellOverrides,
    );
    const subjectId = req.user?.sub;
    if (!subjectId)
      throw new ForbiddenException('This action is not permitted.');
    return this.invitations.accept(
      {
        subjectId,
        tenantId: req.user?.tenant_id ?? null,
        verifiedEmail: req.user?.email ?? null,
        now: new Date(),
      },
      body,
    );
  }

  @Post(':id/revoke')
  @HttpCode(HttpStatus.OK)
  @SkipRoles() // Authority is the role grant, checked by SchoolCapabilityGuard.
  @SchoolCapability('BP-INVITATION-REVOKE-001')
  @UseGuards(InvitationRevokeGate, SchoolCapabilityGuard, RecentReauthGuard)
  @ApiOperation({ summary: 'Revoke one pending invitation (compare-and-set)' })
  @ApiOkResponse({ type: IdentityInvitationIssuedDto })
  revoke(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: IdentityInvitationRevokeDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.invitations.revoke(issuerContext(req), id, body);
  }
}

function issuerContext(req: RoleScopedRequest): InvitationIssueContext {
  const tenantId = requireTenantId(req.user?.tenant_id);
  const actorUserId = req.user?.sub ?? req.user?.userId ?? null;
  if (!actorUserId || !req.organizationScope) {
    throw new ForbiddenException('This action is not permitted.');
  }
  return {
    tenantId,
    actorUserId,
    scope: req.organizationScope,
    now: new Date(),
  };
}
