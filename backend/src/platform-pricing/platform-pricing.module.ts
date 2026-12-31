import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { SupabaseModule } from '../supabase/supabase.module';
import { TenancyLifecycleAuthority } from '../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { TenancyLifecycleModule } from '../tenancy-lifecycle/tenancy-lifecycle.module';
import { ApprovedPriceReader } from './approved-price.reader';
import { PRICE_LIST_AUTHORITY } from './price-list-authority';
import { PriceListController } from './price-list.controller';
import { PriceListService } from './price-list.service';
import { SchoolOfferController } from './school-offer.controller';
import { SchoolOfferService } from './school-offer.service';

/**
 * Mounted by AppModule; all six routes are catalogued deny_only (BM-244). The
 * authority is the commercial offer's own, exported by that module. The
 * billing reader is exported for the activation and billing owners.
 */
@Module({
  imports: [SupabaseModule, PrismaModule, TenancyLifecycleModule],
  controllers: [PriceListController, SchoolOfferController],
  providers: [
    { provide: PRICE_LIST_AUTHORITY, useExisting: TenancyLifecycleAuthority },
    ApprovedPriceReader,
    PriceListService,
    SchoolOfferService,
  ],
  exports: [ApprovedPriceReader],
})
export class PlatformPricingModule {}
