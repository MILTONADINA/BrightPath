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
import { AllowWhileReadOnly } from '../school-standing/school-standing.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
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
import { OneTimeLinkResponse } from './one-time-link-response.decorator';
import { RelationshipReleaseGate } from './learner-relationships-release.guard';
import { authorizeGuardianInvitationIssue } from './identity-guardian-invitation-gate.helper';
import { invitationIssuerContext } from './identity-invitation-issuer-context.helper';
import {
  IdentityInvitationAcceptDto,
  IdentityInvitationIssueDto,
  IdentityInvitationIssuedDto,
  IdentityInvitationIssuedWithLinkDto,
  IdentityInvitationRevokeDto,
  IdentityInvitationAcceptedDto,
} from './dto/identity-invitation.dto';

/** Feature 21 invitations. Every route: release gate (FR-005), role-grant
 * capability at the named school, fresh re-authentication (FR-025); a guardian
 * invitation also needs its purpose row and relationship.guardian.write. */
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
    @Optional()
    private readonly relationships: RelationshipReleaseGate = new RelationshipReleaseGate(),
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @OneTimeLinkResponse() // INV-SEC-218: one-time link; no-store, never idempotency-cached.
  @SkipRoles() // Authority is the role grant, checked by SchoolCapabilityGuard.
  @SchoolCapability('BP-INVITATION-ISSUE-001')
  @UseGuards(InvitationIssueGate, SchoolCapabilityGuard, RecentReauthGuard)
  @ApiOperation({ summary: 'Issue one hashed, scope-bound pending invitation' })
  @ApiCreatedResponse({ type: IdentityInvitationIssuedWithLinkDto })
  issue(
    @Body() body: IdentityInvitationIssueDto,
    @Req() req: RoleScopedRequest,
  ) {
    if (body.purpose === 'guardian') {
      authorizeGuardianInvitationIssue(
        this.relationships,
        req.authorizedRoles ?? [],
      );
    }
    return this.invitations.issue(invitationIssuerContext(req), body);
  }

  @Post('accept')
  @HttpCode(HttpStatus.OK)
  @AllowWhileReadOnly() // INV-AUTHZ-563: none can be issued afterwards.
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
    return this.invitations.revoke(invitationIssuerContext(req), id, body);
  }
}
