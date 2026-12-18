import type { AdmissionRequest } from '../release-authority/runtime-operation-admission.helper';
import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  INVITATION_POLICY_PORTS,
  UNCONFIGURED_INVITATION_PORTS,
  type InvitationPolicyPorts,
} from './identity-invitation.ports';
import {
  issueIdentityInvitation,
  type InvitationIssueContext,
} from './identity-invitation-issue.helper';
import { setupLinkOrigin } from './invitation-setup-link-delivery.adapter';
import {
  issuePlatformAdministratorInvitation,
  type PlatformInvitationActor,
} from './platform-administrator-invitation.helper';
import type { PlatformAdministratorInvitationIssueDto } from './dto/platform-administrator-invitation.dto';
import {
  acceptIdentityInvitation,
  type InvitationAcceptSession,
} from './identity-invitation-accept.helper';
import { revokeIdentityInvitation } from './identity-invitation-revoke.helper';
import { reissueIdentityInvitation } from './identity-invitation-reissue.helper';
import { withInvitationDenialAudit } from './identity-invitation-denial-audit.helper';
import { RelationshipReleaseGate } from './learner-relationships-release.guard';
import {
  authorizeGuardianInvitationIssue,
  guardianInvitationAdmitted,
} from './identity-guardian-invitation-gate.helper';
import type {
  IdentityInvitationAcceptDto,
  IdentityInvitationIssueDto,
  IdentityInvitationIssuedDto,
  IdentityInvitationReissueDto,
  IdentityInvitationRevokeDto,
} from './dto/identity-invitation.dto';

/**
 * US-21.2 / US-21.3 / FR-019 / FR-020 / FR-025 / FR-026 invitation lifecycle
 * on identity_invitations (DC-3). Controllers apply the release gate, the
 * deny-by-default capability and the purpose-bound step-up first.
 */
@Injectable()
export class IdentityInvitationsService {
  private readonly ports: InvitationPolicyPorts;
  private readonly relationships: RelationshipReleaseGate;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() @Inject(INVITATION_POLICY_PORTS) ports?: InvitationPolicyPorts,
    @Optional() relationships?: RelationshipReleaseGate,
  ) {
    this.ports = ports ?? UNCONFIGURED_INVITATION_PORTS;
    this.relationships = relationships ?? new RelationshipReleaseGate();
  }

  /** Exact https portal origin the one-time link points at (INV-SEC-218). */
  private linkOrigin(): string | null {
    return setupLinkOrigin(process.env.BFF_PORTAL_ORIGIN);
  }

  issue(ctx: InvitationIssueContext, body: IdentityInvitationIssueDto) {
    return withInvitationDenialAudit(this.prisma, ctx, 'issue', () =>
      issueIdentityInvitation(
        {
          prisma: this.prisma,
          ports: this.ports,
          linkOrigin: this.linkOrigin(),
        },
        ctx,
        body,
      ),
    );
  }

  /** Platform-scope: an operator invites the first school administrator. */
  issuePlatformAdministrator(
    actor: PlatformInvitationActor,
    tenantId: string,
    body: PlatformAdministratorInvitationIssueDto,
  ) {
    return issuePlatformAdministratorInvitation(
      { prisma: this.prisma, ports: this.ports, linkOrigin: this.linkOrigin() },
      actor,
      tenantId,
      body,
    );
  }

  accept(session: InvitationAcceptSession, body: IdentityInvitationAcceptDto) {
    return acceptIdentityInvitation(
      {
        prisma: this.prisma,
        ports: this.ports,
        guardianPurposeAdmitted: () =>
          guardianInvitationAdmitted(this.relationships, session.admission),
      },
      session,
      body,
    );
  }

  /** Revoke one pending invitation (compare-and-set; audited in the same tx). */
  revoke(
    ctx: InvitationIssueContext,
    invitationId: string,
    body: IdentityInvitationRevokeDto,
  ): Promise<IdentityInvitationIssuedDto> {
    return withInvitationDenialAudit(this.prisma, ctx, 'revoke', () =>
      revokeIdentityInvitation(
        this.prisma,
        ctx,
        invitationId,
        body,
        this.ports,
      ),
    );
  }

  /**
   * INV-SEC-221: revoke a pending invitation and issue its replacement in one
   * transaction; the one-time link is returned once. `roles` feeds the
   * guardian capability re-check for a guardian invitation.
   */
  reissue(
    ctx: InvitationIssueContext,
    invitationId: string,
    body: IdentityInvitationReissueDto,
    roles: readonly string[],
    request: AdmissionRequest | undefined,
  ) {
    return withInvitationDenialAudit(this.prisma, ctx, 'reissue', () =>
      reissueIdentityInvitation(
        {
          prisma: this.prisma,
          ports: this.ports,
          linkOrigin: this.linkOrigin(),
          authorizeGuardian: () =>
            authorizeGuardianInvitationIssue(
              this.relationships,
              roles,
              request,
            ),
        },
        ctx,
        invitationId,
        body,
      ),
    );
  }
}
