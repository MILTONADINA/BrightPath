import { Inject, Injectable, Optional } from '@nestjs/common';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { PrismaService } from '../prisma/prisma.service';
import {
  INVITATION_POLICY_PORTS,
  UNCONFIGURED_INVITATION_PORTS,
  type InvitationPolicyPorts,
} from './identity-invitation.ports';
import { setupLinkOrigin } from './invitation-setup-link-delivery.adapter';
import {
  reissuePlatformAdministratorInvitation,
  revokePlatformAdministratorInvitation,
} from './platform-administrator-invitation-lifecycle.helper';
import type { PlatformInvitationActor } from './platform-administrator-invitation.helper';
import type {
  IdentityInvitationReissueDto,
  IdentityInvitationRevokeDto,
} from './dto/identity-invitation.dto';

/** INV-AUTHZ-352: the operator's revoke and re-issue on identity_invitations. */
@Injectable()
export class PlatformAdministratorInvitationLifecycleService {
  private readonly ports: InvitationPolicyPorts;

  constructor(
    private readonly prisma: PrismaService,
    private readonly sources: AuthoritySourceResolver,
    @Optional() @Inject(INVITATION_POLICY_PORTS) ports?: InvitationPolicyPorts,
  ) {
    const base = ports ?? UNCONFIGURED_INVITATION_PORTS;
    this.ports = {
      ...base,
      withinInviterCeiling: async (args, tx) =>
        Boolean(tx) &&
        (await this.sources.operatorAtEffect(
          args.inviterId,
          'identity.platform_administrator.invitation_manage',
          tx,
        )) &&
        base.withinInviterCeiling(args, tx),
    };
  }

  private deps() {
    return {
      prisma: this.prisma,
      ports: this.ports,
      linkOrigin: setupLinkOrigin(process.env.BFF_PORTAL_ORIGIN),
    };
  }

  revoke(
    actor: PlatformInvitationActor,
    tenantId: string,
    invitationId: string,
    body: IdentityInvitationRevokeDto,
  ) {
    return revokePlatformAdministratorInvitation(
      this.deps(),
      actor,
      tenantId,
      invitationId,
      body,
    );
  }

  reissue(
    actor: PlatformInvitationActor,
    tenantId: string,
    invitationId: string,
    body: IdentityInvitationReissueDto,
  ) {
    return reissuePlatformAdministratorInvitation(
      this.deps(),
      actor,
      tenantId,
      invitationId,
      body,
    );
  }
}
