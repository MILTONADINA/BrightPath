import { Module } from '@nestjs/common';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { PrismaModule } from '../prisma/prisma.module';
import { SupabaseModule } from '../supabase/supabase.module';
import { SessionElevationTenancyLifecycleStepUp } from '../tenancy-lifecycle/session-elevation-step-up.adapter';
import {
  TENANCY_LIFECYCLE_GRANTS,
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
} from '../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { ApprovedPriceReader } from './approved-price.reader';
import { PRICE_LIST_AUTHORITY } from './price-list-authority';
import { PriceListController } from './price-list.controller';
import { PriceListService } from './price-list.service';
import { SchoolOfferController } from './school-offer.controller';
import { SchoolOfferService } from './school-offer.service';

/**
 * Mounted by AppModule; all six routes are catalogued deny_only (BM-244). The
 * authority is the commercial offer's, bound as that module binds it. The
 * billing reader is exported for the activation and billing owners.
 */
@Module({
  imports: [SupabaseModule, PrismaModule, RoleGrantsModule],
  controllers: [PriceListController, SchoolOfferController],
  providers: [
    {
      provide: TENANCY_LIFECYCLE_GRANTS,
      useExisting: RoleGrantTenancyLifecycleGrants,
    },
    {
      provide: TENANCY_LIFECYCLE_STEP_UP,
      useClass: SessionElevationTenancyLifecycleStepUp,
    },
    TenancyLifecycleAuthority,
    { provide: PRICE_LIST_AUTHORITY, useExisting: TenancyLifecycleAuthority },
    ApprovedPriceReader,
    PriceListService,
    SchoolOfferService,
  ],
  exports: [ApprovedPriceReader],
})
export class PlatformPricingModule {}
