import { Module } from '@nestjs/common';
import { ReleaseAdmissionSetModule } from '../release-authority/release-admission-set.provider';
import { RelationshipReleaseGate } from './learner-relationships-release.guard';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { PlatformInvitationListController } from './platform-invitation-list.controller';
import { PlatformAdministratorInvitationLifecycleController } from './platform-administrator-invitation-lifecycle.controller';
import { PlatformAdministratorInvitationLifecycleService } from './platform-administrator-invitation-lifecycle.service';
import { PrismaModule } from '../prisma/prisma.module';
import { IdentityAccountController } from './identity-account.controller';
import { IdentityAccountService } from './identity-account.service';
import {
  ACCOUNT_STATUS_CUSTODY_PROVIDER,
  ACCOUNT_STATUS_EDGES_PROVIDER,
  ACCOUNT_STATUS_REASONS_PROVIDER,
} from './identity-account-status-edges.token';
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
import { IdentityRecoveryAssistController } from './identity-recovery-assist.controller';
import { IdentityRecoveryAssistService } from './identity-recovery-assist.service';
import { RecoveryAssistGate } from './identity-recovery-assist.gate';
import { IdentityInvitationReissueController } from './identity-invitation-reissue.controller';
import { IdentityInvitationsService } from './identity-invitations.service';
import {
  InvitationIssueGate,
  InvitationRevokeGate,
  InvitationReissueGate,
  InvitationReissueCapabilityGuard,
} from './identity-invitation-gates.guard';
import { LearnerRelationshipsController } from './learner-relationships.controller';
import { LearnerRelationshipsSelfController } from './learner-relationships-self.controller';
import { LearnerRelationshipsService } from './learner-relationships.service';
import { EmailModule } from '../communication/email/email.module';
import { INVITATION_POLICY_PORTS_PROVIDER } from './invitation-policy-ports.provider';

/**
 * Feature 21: identity, principal binding, invitations and learner
 * relationships (features/feature-21-identity-relationships.md). Every route
 * ships dark behind the per-requirement release gate (FR-005).
 */
@Module({
  imports: [
    RoleGrantsModule,
    PrismaModule,
    ReleaseAdmissionSetModule,
    EmailModule,
  ],
  controllers: [
    IdentityAccountController,
    IdentityContactChangeController,
    IdentityContactChangeOperatorController,
    IdentityInvitationsController,
    IdentityInvitationReissueController,
    IdentityRecoveryAssistController,
    PlatformAdministratorInvitationsController,
    PlatformInvitationListController,
    PlatformAdministratorInvitationLifecycleController,
    LearnerRelationshipsController,
    LearnerRelationshipsSelfController,
  ],
  providers: [
    PlatformAdministratorInvitationLifecycleService,
    RelationshipReleaseGate,
    IdentityAccountService,
    // FR-016: the reviewed, empty edge table (DECISION::BP-ACCOUNT-STATUS-001).
    ACCOUNT_STATUS_EDGES_PROVIDER,
    ACCOUNT_STATUS_REASONS_PROVIDER,
    ACCOUNT_STATUS_CUSTODY_PROVIDER,
    IdentityInvitationsService,
    IdentityRecoveryAssistService,
    RecoveryAssistGate,
    LearnerRelationshipsService,
    InvitationIssueGate,
    InvitationRevokeGate,
    InvitationReissueGate,
    InvitationReissueCapabilityGuard,
    PlatformInvitationGate,
    IdentityContactChangeService,
    ContactChangeGate,
    ContactChangeOperatorGate,
    // Production binds the unconfigured ports: no live provider or keys.
    {
      provide: CONTACT_CHANGE_PORTS,
      useValue: UNCONFIGURED_CONTACT_CHANGE_PORTS,
    },
    // OWNER-GRANT-001 / OWNER-INVITE-001: the one shared invitation ports
    // binding (role-grant ceiling and grant, single delivery path).
    INVITATION_POLICY_PORTS_PROVIDER,
  ],
})
export class IdentityModule {}
