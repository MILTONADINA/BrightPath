import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PrismaModule } from '../prisma/prisma.module';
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
 * through WaveA2WiringModule. No route mounts any of them. A legal hold is
 * published and lifted by a person the school named for the family
 * `privacy.legal_hold`; its routes wait for a registered legal-hold
 * requirement. The schema-variant and jurisdiction-profile controllers return
 * with the platform operator authority piece; no grant source exists for those
 * families, so their port stays on the refusing default.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  providers: [
    { provide: NAMED_APPROVER, useExisting: NamedApproverService },
    LocalePolicyLegalHoldService,
    { provide: CONTROL_PLANE_AUTHORITY, useClass: NoControlPlaneAuthority },
    LocalePolicyVariantLifecycleService,
    LocalePolicyJurisdictionLifecycleService,
  ],
})
export class LocalePolicyLifecycleModule {}
