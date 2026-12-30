import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PrismaModule } from '../prisma/prisma.module';
import { LocalePolicyAdmissionGuard } from './locale-policy-admission.guard';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import {
  JURISDICTION_CONTROL_AUTHORITY,
  PlatformOperatorJurisdictionAuthority,
} from './locale-policy-jurisdiction-authority.service';
import { LocalePolicyJurisdictionLifecycleController } from './locale-policy-jurisdiction-lifecycle.controller';
import { LocalePolicyLegalHoldController } from './locale-policy-legal-hold.controller';
import { LocalePolicyJurisdictionLifecycleService } from './locale-policy-jurisdiction-lifecycle.service';
import {
  CONTROL_PLANE_AUTHORITY,
  NAMED_APPROVER,
  NoControlPlaneAuthority,
} from './locale-policy-authority.ports';
import { LocalePolicyLegalHoldService } from './locale-policy-legal-hold.service';
import { LocalePolicyVariantLifecycleService } from './locale-policy-variant-lifecycle.service';

/**
 * The record lifecycles of feature 24 (audit J126, J127, J128), registered
 * through WaveA2WiringModule. A legal hold is published and lifted by a person
 * the school named for the family `privacy.legal_hold` (LH-1). Jurisdiction
 * profiles belong to platform operators (JP-2). The schema variant routes are
 * a separate piece and their port stays on the refusing default here.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [
    LocalePolicyLegalHoldController,
    LocalePolicyJurisdictionLifecycleController,
  ],
  providers: [
    LocalePolicyAdmissionGuard,
    LocalePolicyCapabilityGuard,
    LocalePolicyCapabilityService,
    {
      provide: JURISDICTION_CONTROL_AUTHORITY,
      useClass: PlatformOperatorJurisdictionAuthority,
    },
    { provide: NAMED_APPROVER, useExisting: NamedApproverService },
    LocalePolicyLegalHoldService,
    { provide: CONTROL_PLANE_AUTHORITY, useClass: NoControlPlaneAuthority },
    LocalePolicyVariantLifecycleService,
    LocalePolicyJurisdictionLifecycleService,
  ],
})
export class LocalePolicyLifecycleModule {}
