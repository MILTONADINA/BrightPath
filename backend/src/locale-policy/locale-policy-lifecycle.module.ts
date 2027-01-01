import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PrismaModule } from '../prisma/prisma.module';
import { LocalePolicyJurisdictionLifecycleService } from './locale-policy-jurisdiction-lifecycle.service';
import {
  CONTROL_PLANE_AUTHORITY,
  NAMED_APPROVER,
} from './locale-policy-authority.ports';
import { PlatformOperatorVariantAuthority } from './locale-policy-control-authority.service';
import { LocalePolicyLegalHoldService } from './locale-policy-legal-hold.service';
import { LocalePolicyVariantLifecycleController } from './locale-policy-variant-lifecycle.controller';
import { LocalePolicyVariantLifecycleService } from './locale-policy-variant-lifecycle.service';
import { LocalePolicyWriteFence } from './locale-policy-write-fence';

/**
 * The record lifecycles of feature 24 (audit J126, J127, J128), registered
 * through WaveA2WiringModule. Only the schema variant catalogue has routes
 * (SV-1), for platform operators (SV-2). A legal hold is published and lifted
 * by a person the school named for the family `privacy.legal_hold`; its routes
 * wait for a registered legal-hold requirement. Jurisdiction profiles have no
 * route and their family stays refused.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [LocalePolicyVariantLifecycleController],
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
