import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { LocalePolicyAdmissionGuard } from './locale-policy-admission.guard';
import { LocalePolicyJurisdictionLifecycleController } from './locale-policy-jurisdiction-lifecycle.controller';
import { LocalePolicyJurisdictionLifecycleService } from './locale-policy-jurisdiction-lifecycle.service';
import {
  CONTROL_PLANE_AUTHORITY,
  NAMED_APPROVER,
  NoControlPlaneAuthority,
} from './locale-policy-authority.ports';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import { LocalePolicyLegalHoldController } from './locale-policy-legal-hold.controller';
import { LocalePolicyLegalHoldService } from './locale-policy-legal-hold.service';
import { LocalePolicyVariantLifecycleController } from './locale-policy-variant-lifecycle.controller';
import { LocalePolicyVariantLifecycleService } from './locale-policy-variant-lifecycle.service';

/**
 * The record lifecycles of feature 24 (audit J126, J127, J128). Not imported by
 * any module yet: the module registration owner adds it together with the
 * release catalogue entries and the regenerated client projections. A legal
 * hold is published and lifted by a person the school named for the family
 * `privacy.legal_hold`. No grant source exists for the control-plane families,
 * so their port stays on the refusing default.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [
    LocalePolicyVariantLifecycleController,
    LocalePolicyJurisdictionLifecycleController,
    LocalePolicyLegalHoldController,
  ],
  providers: [
    LocalePolicyAdmissionGuard,
    LocalePolicyCapabilityGuard,
    LocalePolicyCapabilityService,
    { provide: NAMED_APPROVER, useExisting: NamedApproverService },
    LocalePolicyLegalHoldService,
    PlatformOperatorGrantGuard,
    { provide: CONTROL_PLANE_AUTHORITY, useClass: NoControlPlaneAuthority },
    LocalePolicyVariantLifecycleService,
    LocalePolicyJurisdictionLifecycleService,
  ],
})
export class LocalePolicyLifecycleModule {}
