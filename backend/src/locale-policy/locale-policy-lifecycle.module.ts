import { Module } from '@nestjs/common';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { LocalePolicyAdmissionGuard } from './locale-policy-admission.guard';
import { LocalePolicyJurisdictionLifecycleController } from './locale-policy-jurisdiction-lifecycle.controller';
import { LocalePolicyJurisdictionLifecycleService } from './locale-policy-jurisdiction-lifecycle.service';
import {
  CONTROL_PLANE_AUTHORITY,
  NAMED_APPROVER,
  NoControlPlaneAuthority,
  NoNamedApprover,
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
 * release catalogue entries and the regenerated client projections. Every
 * authority port is bound to its refusing default: `privacy.legal_hold` is not
 * a school-named approver family yet, and no grant source exists for the
 * control-plane families.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    LocalePolicyVariantLifecycleController,
    LocalePolicyJurisdictionLifecycleController,
    LocalePolicyLegalHoldController,
  ],
  providers: [
    LocalePolicyAdmissionGuard,
    LocalePolicyCapabilityGuard,
    LocalePolicyCapabilityService,
    { provide: NAMED_APPROVER, useClass: NoNamedApprover },
    LocalePolicyLegalHoldService,
    PlatformOperatorGrantGuard,
    { provide: CONTROL_PLANE_AUTHORITY, useClass: NoControlPlaneAuthority },
    LocalePolicyVariantLifecycleService,
    LocalePolicyJurisdictionLifecycleService,
  ],
})
export class LocalePolicyLifecycleModule {}
