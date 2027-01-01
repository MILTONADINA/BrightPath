import { Module } from '@nestjs/common';
import { familyControllersInBuild } from '../common/department-family-release.helper';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { SCHOOL_APPROVERS } from '../common/security-content/governed-record.helper';
import { PrismaModule } from '../prisma/prisma.module';
import { SecurityActorService } from './security-actor.service';
import { schoolApproversFrom } from './security-approver-bindings.helper';
import { SecurityEntryProceduresController } from './security-entry-procedures.controller';
import { SecurityEntryProceduresService } from './security-entry-procedures.service';
import { SecurityGovernanceAccess } from './security-governance-access.service';
import { SecurityRetentionPoliciesController } from './security-retention-policies.controller';
import { SecurityRetentionPoliciesService } from './security-retention-policies.service';
import { SECURITY_CAPABILITY_GRANTS } from './security-operations-capability.guard';
import { StoredSecurityCapabilityGrants } from './stored-security-capability-grants';

/** Absent from a release-restricted runtime, like the rest of the family. */
export const SECURITY_GOVERNANCE_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-SECURITY-001',
  [SecurityEntryProceduresController, SecurityRetentionPoliciesController],
);

/**
 * Feature 33 FR-029/FR-030. Part of the security department family. The entry
 * procedure and retention policy publishers are the school-named grants. This
 * module has its own injection scope, so the stored grant source is bound here
 * too: drafting admits a holder of the capability at their school.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [...SECURITY_GOVERNANCE_CONTROLLERS],
  providers: [
    {
      provide: SCHOOL_APPROVERS,
      useFactory: schoolApproversFrom,
      inject: [NamedApproverService],
    },
    {
      provide: SECURITY_CAPABILITY_GRANTS,
      useClass: StoredSecurityCapabilityGrants,
    },
    SecurityActorService,
    SecurityGovernanceAccess,
    SecurityEntryProceduresService,
    SecurityRetentionPoliciesService,
  ],
})
export class SecurityGovernanceModule {}
