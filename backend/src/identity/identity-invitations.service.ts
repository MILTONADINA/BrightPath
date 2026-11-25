import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import {
  INVITATION_POLICY_PORTS,
  UNCONFIGURED_INVITATION_PORTS,
  type InvitationPolicyPorts,
} from './identity-invitation.ports';
import {
  issueIdentityInvitation,
  type InvitationIssueContext,
} from './identity-invitation-issue.helper';
import {
  issuePlatformAdministratorInvitation,
  type PlatformInvitationActor,
} from './platform-administrator-invitation.helper';
import type { PlatformAdministratorInvitationIssueDto } from './dto/platform-administrator-invitation.dto';
import {
  acceptIdentityInvitation,
  type InvitationAcceptSession,
} from './identity-invitation-accept.helper';
import { RelationshipReleaseGate } from './learner-relationships-release.guard';
import { guardianInvitationAdmitted } from './identity-guardian-invitation-gate.helper';
import type {
  IdentityInvitationAcceptDto,
  IdentityInvitationIssueDto,
  IdentityInvitationIssuedDto,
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

  issue(ctx: InvitationIssueContext, body: IdentityInvitationIssueDto) {
    return issueIdentityInvitation(
      { prisma: this.prisma, ports: this.ports },
      ctx,
      body,
    );
  }

  /** Platform-scope: an operator invites the first school administrator. */
  issuePlatformAdministrator(
    actor: PlatformInvitationActor,
    tenantId: string,
    body: PlatformAdministratorInvitationIssueDto,
  ) {
    return issuePlatformAdministratorInvitation(
      { prisma: this.prisma, ports: this.ports },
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
          guardianInvitationAdmitted(this.relationships),
      },
      session,
      body,
    );
  }

  /** Revoke one pending invitation (compare-and-set; audited in the same tx). */
  async revoke(
    ctx: InvitationIssueContext,
    invitationId: string,
    body: IdentityInvitationRevokeDto,
  ): Promise<IdentityInvitationIssuedDto> {
    const notFound = () =>
      new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Invitation not found.',
      );
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.identity_invitations.findFirst({
        where: {
          id: invitationId,
          tenant_id: ctx.tenantId,
          ...requiredOrganizationRecordScopeWhere(ctx.scope),
        },
        select: {
          id: true,
          organization_id: true,
          state: true,
          expires_at: true,
          version: true,
          revoke_intent_id: true,
        },
      });
      if (!row) throw notFound();
      const view = (state: string, version: number) => ({
        id: row.id,
        state,
        expires_at: row.expires_at.toISOString(),
        version,
      });
      // ZERO_OR_ONE: the same revoke intent returns its first outcome.
      if (row.revoke_intent_id === body.intent_id)
        return view(row.state, row.version);
      if (row.state !== 'pending' || row.version !== body.expected_version) {
        throw new DomainException(
          ErrorCode.IDENTITY_INVITATION_CONFLICT,
          'The invitation changed since it was read. Reload and try again.',
        );
      }
      const next = row.version + 1;
      const updated = await tx.identity_invitations.updateMany({
        where: {
          id: row.id,
          tenant_id: ctx.tenantId,
          state: 'pending',
          version: row.version,
        },
        data: {
          state: 'revoked',
          revoked_at: ctx.now,
          revoked_by: ctx.actorUserId,
          revoke_intent_id: body.intent_id,
          version: next,
          updated_at: ctx.now,
        },
      });
      if (updated.count !== 1) {
        throw new DomainException(
          ErrorCode.IDENTITY_INVITATION_CONFLICT,
          'The invitation changed since it was read. Reload and try again.',
        );
      }
      await tx.audit_logs.create({
        data: {
          tenant_id: ctx.tenantId,
          user_id: ctx.actorUserId,
          action: 'identity.invitation.revoked',
          resource_type: 'identity_invitation',
          resource_id: row.id,
          school_id: row.organization_id,
          status: 'success',
          changes: { version: next },
        },
      });
      return view('revoked', next);
    });
  }
}
