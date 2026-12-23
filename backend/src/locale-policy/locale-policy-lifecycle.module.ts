import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PrismaModule } from '../prisma/prisma.module';
import { LocalePolicyAdmissionGuard } from './locale-policy-admission.guard';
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
import { LocalePolicyVariantLifecycleService } from './locale-policy-variant-lifecycle.service';

/**
 * The record lifecycles of feature 24 (audit J126, J127, J128). Mounted through
 * WaveA2WiringModule; their catalogue entries grant nothing. A legal
 * hold is published and lifted by a person the school named for the family
 * `privacy.legal_hold`. The schema-variant and jurisdiction-profile services are
 * not mounted on any route: their controllers return with the platform operator
 * authority piece. No grant source exists for those families, so their port
 * stays on the refusing default.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [LocalePolicyLegalHoldController],
  providers: [
    LocalePolicyAdmissionGuard,
    LocalePolicyCapabilityGuard,
    LocalePolicyCapabilityService,
    { provide: NAMED_APPROVER, useExisting: NamedApproverService },
    LocalePolicyLegalHoldService,
    { provide: CONTROL_PLANE_AUTHORITY, useClass: NoControlPlaneAuthority },
    LocalePolicyVariantLifecycleService,
    LocalePolicyJurisdictionLifecycleService,
  ],
})
export class LocalePolicyLifecycleModule {}
