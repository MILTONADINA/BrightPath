import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { IdentityAccountController } from './identity-account.controller';
import { IdentityAccountService } from './identity-account.service';
import { IdentityInvitationsController } from './identity-invitations.controller';
import { IdentityInvitationsService } from './identity-invitations.service';
import {
  InvitationIssueGate,
  InvitationRevokeGate,
} from './identity-invitation-gates.guard';
import { LearnerRelationshipsController } from './learner-relationships.controller';
import { LearnerRelationshipsService } from './learner-relationships.service';

/**
 * Feature 21: identity, principal binding, invitations and learner
 * relationships (features/feature-21-identity-relationships.md). Every route
 * ships dark behind the per-requirement release gate (FR-005).
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    IdentityAccountController,
    IdentityInvitationsController,
    LearnerRelationshipsController,
  ],
  providers: [
    IdentityAccountService,
    IdentityInvitationsService,
    LearnerRelationshipsService,
    InvitationIssueGate,
    InvitationRevokeGate,
  ],
})
export class IdentityModule {}
