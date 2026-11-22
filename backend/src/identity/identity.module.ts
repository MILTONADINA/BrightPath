import { Module } from '@nestjs/common';
import { ReleaseAdmissionSetModule } from '../release-authority/release-admission-set.provider';
import { RelationshipReleaseGate } from './learner-relationships-release.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { IdentityAccountController } from './identity-account.controller';
import { IdentityAccountService } from './identity-account.service';
import { IdentityContactChangeController } from './identity-contact-change.controller';
import { IdentityContactChangeOperatorController } from './identity-contact-change-operator.controller';
import { IdentityContactChangeService } from './identity-contact-change.service';
import {
  ContactChangeGate,
  ContactChangeOperatorGate,
} from './identity-contact-change.guard';
import {
  CONTACT_CHANGE_PORTS,
  UNCONFIGURED_CONTACT_CHANGE_PORTS,
} from './identity-contact-change.ports';
import { IdentityInvitationsController } from './identity-invitations.controller';
import {
  PlatformAdministratorInvitationsController,
  PlatformInvitationGate,
} from './platform-administrator-invitations.controller';
import { IdentityInvitationsService } from './identity-invitations.service';
import {
  InvitationIssueGate,
  InvitationRevokeGate,
} from './identity-invitation-gates.guard';
import { LearnerRelationshipsController } from './learner-relationships.controller';
import { LearnerRelationshipsService } from './learner-relationships.service';
import { PrismaService } from '../prisma/prisma.service';
import { INVITATION_POLICY_PORTS } from './identity-invitation.ports';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import { invitationDeliveryBinding } from './invitation-capture-delivery.adapter';
import { EmailModule } from '../communication/email/email.module';
import { EmailService } from '../communication/email/email.service';
import { SystemEmailLinkCustody } from '../communication/email/system-email/system-email-link-custody.helper';
import { EmailCeremonyLinkMailer } from '../auth/web-ceremonies/ceremony-link-mailer.helper';

/**
 * Feature 21: identity, principal binding, invitations and learner
 * relationships (features/feature-21-identity-relationships.md). Every route
 * ships dark behind the per-requirement release gate (FR-005).
 */
@Module({
  imports: [PrismaModule, ReleaseAdmissionSetModule, EmailModule],
  controllers: [
    IdentityAccountController,
    IdentityContactChangeController,
    IdentityContactChangeOperatorController,
    IdentityInvitationsController,
    PlatformAdministratorInvitationsController,
    LearnerRelationshipsController,
  ],
  providers: [
    RelationshipReleaseGate,
    IdentityAccountService,
    IdentityInvitationsService,
    LearnerRelationshipsService,
    InvitationIssueGate,
    InvitationRevokeGate,
    PlatformInvitationGate,
    IdentityContactChangeService,
    ContactChangeGate,
    ContactChangeOperatorGate,
    // Production binds the unconfigured ports: no live provider or keys.
    {
      provide: CONTACT_CHANGE_PORTS,
      useValue: UNCONFIGURED_CONTACT_CHANGE_PORTS,
    },
    // OWNER-GRANT-001: ceiling and acceptance grant from the role-grant store.
    // OWNER-INVITE-001: delivery emails the ACCOUNT_SETUP ceremony link through
    // the single email operation (LB-17), or writes the local capture file when
    // INVITATION_CAPTURE_ENABLED is set; without a portal origin it refuses and
    // the issue path withdraws the pending invitation (FR-020).
    {
      provide: INVITATION_POLICY_PORTS,
      useFactory: (
        prisma: PrismaService,
        email: EmailService,
        custody: SystemEmailLinkCustody,
      ) => ({
        ...roleGrantInvitationPorts(prisma),
        ...invitationDeliveryBinding(
          process.env,
          new EmailCeremonyLinkMailer(email, custody),
        ),
      }),
      inject: [PrismaService, EmailService, SystemEmailLinkCustody],
    },
  ],
})
export class IdentityModule {}
