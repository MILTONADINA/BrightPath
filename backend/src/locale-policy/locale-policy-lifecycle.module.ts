import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PrismaModule } from '../prisma/prisma.module';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { LocalePolicyJurisdictionLifecycleController } from './locale-policy-jurisdiction-lifecycle.controller';
import { LocalePolicyJurisdictionLifecycleService } from './locale-policy-jurisdiction-lifecycle.service';
import {
  CONTROL_PLANE_AUTHORITY,
  NAMED_APPROVER,
} from './locale-policy-authority.ports';
import { PlatformOperatorVariantAuthority } from './locale-policy-control-authority.service';
import { LocalePolicyLegalHoldController } from './locale-policy-legal-hold.controller';
import { LocalePolicyLegalHoldService } from './locale-policy-legal-hold.service';
import { LocalePolicyVariantLifecycleController } from './locale-policy-variant-lifecycle.controller';
import { LocalePolicyVariantLifecycleService } from './locale-policy-variant-lifecycle.service';
import { LocalePolicyWriteFence } from './locale-policy-write-fence';

/**
 * The record lifecycles of feature 24 (audit J126, J127, J128), registered
 * through WaveA2WiringModule. The schema variant catalogue has routes for
 * platform operators (SV-1, SV-2), and jurisdiction profiles for operators the
 * signed roster names (JP-1, JP-2). A legal hold is placed, published
 * and lifted by people the school named for the family `privacy.legal_hold`
 * (LH-1, LH-2).
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule, RoleGrantsModule],
  controllers: [
    LocalePolicyVariantLifecycleController,
    LocalePolicyJurisdictionLifecycleController,
    LocalePolicyLegalHoldController,
  ],
  providers: [
    { provide: NAMED_APPROVER, useExisting: NamedApproverService },
    LocalePolicyLegalHoldService,
    LocalePolicyWriteFence,
    {
      provide: CONTROL_PLANE_AUTHORITY,
      useClass: PlatformOperatorVariantAuthority,
    },
    LocalePolicyVariantLifecycleService,
    LocalePolicyJurisdictionLifecycleService,
  ],
})
export class LocalePolicyLifecycleModule {}
