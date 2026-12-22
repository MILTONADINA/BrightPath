import { Module } from '@nestjs/common';
import { familyControllersInBuild } from '../common/department-family-release.helper';
import {
  REFUSING_SCHOOL_APPROVERS,
  SCHOOL_APPROVERS,
} from '../common/security-content/governed-record.helper';
import { PrismaModule } from '../prisma/prisma.module';
import { SecurityActorService } from './security-actor.service';
import { SecurityEntryProceduresController } from './security-entry-procedures.controller';
import { SecurityEntryProceduresService } from './security-entry-procedures.service';
import { SecurityGovernanceAccess } from './security-governance-access.service';
import { SecurityRetentionPoliciesController } from './security-retention-policies.controller';
import { SecurityRetentionPoliciesService } from './security-retention-policies.service';

/** Absent from a release-restricted runtime, like the rest of the family. */
export const SECURITY_GOVERNANCE_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-SECURITY-001',
  [SecurityEntryProceduresController, SecurityRetentionPoliciesController],
);

/**
 * Feature 33 FR-017/FR-018. Part of the security department family. No
 * capability grant source is bound and the approver port refuses
 * (OWNER-GRANT-001).
 */
@Module({
  imports: [PrismaModule],
  controllers: [...SECURITY_GOVERNANCE_CONTROLLERS],
  providers: [
    { provide: SCHOOL_APPROVERS, useValue: REFUSING_SCHOOL_APPROVERS },
    SecurityActorService,
    SecurityGovernanceAccess,
    SecurityEntryProceduresService,
    SecurityRetentionPoliciesService,
  ],
})
export class SecurityGovernanceModule {}
