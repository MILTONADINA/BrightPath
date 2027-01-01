import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { LocalePolicySettingsController } from '../settings/locale-policy.controller';
import { LocalePolicyAdmissionGuard } from './locale-policy-admission.guard';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import { LocalePolicyErasureExecutorService } from './locale-policy-erasure-executor.service';
import { LocalePolicyErasureService } from './locale-policy-erasure.service';
import { LocalePolicyLevelStructureController } from './locale-policy-level-structure.controller';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import { LocalePolicyRightsAuthorityService } from './locale-policy-rights-authority.service';
import { LocalePolicyRightsIntakeService } from './locale-policy-rights-intake.service';
import { LocalePolicyRightsController } from './locale-policy-rights.controller';
import { LocalePolicySafeguardingBoundaryGuard } from './locale-policy-safeguarding-boundary.guard';
import { LocalePolicySchoolVariantsController } from './locale-policy-school-variants.controller';
import { LocalePolicySubjectController } from './locale-policy-subject.controller';
import { LocalePolicySubjectInForceController } from './locale-policy-subject-in-force.controller';
import { LocalePolicySubjectWriteCheck } from './locale-policy-subject-write-check';
import { LocalePolicyWriteFence } from './locale-policy-write-fence';
import { LocalePolicySubjectService } from './locale-policy-subject.service';

/**
 * Feature 24 (BPA-LOCALE-POLICY): versioned levels and subjects, jurisdiction
 * view, identity-opaque rights intake, erasure plans and the safeguarding
 * domain boundary. Every route ships dark behind LocalePolicyAdmissionGuard.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    LocalePolicySchoolVariantsController,
    LocalePolicyLevelStructureController,
    // Before LocalePolicySubjectController: `in-force` must not match `:id`.
    LocalePolicySubjectInForceController,
    LocalePolicySubjectController,
    LocalePolicySettingsController,
    LocalePolicyRightsController,
  ],
  providers: [
    LocalePolicyAdmissionGuard,
    LocalePolicyCapabilityGuard,
    LocalePolicyCapabilityService,
    LocalePolicyLevelStructureService,
    LocalePolicySubjectService,
    LocalePolicyWriteFence,
    LocalePolicySubjectWriteCheck,
    LocalePolicyRightsAuthorityService,
    LocalePolicyRightsIntakeService,
    LocalePolicyErasureExecutorService,
    LocalePolicyErasureService,
    LocalePolicySafeguardingBoundaryGuard,
  ],
  exports: [LocalePolicySafeguardingBoundaryGuard],
})
export class LocalePolicyModule {}
