import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { SupabaseModule } from '../supabase/supabase.module';
import { ApprovedPriceReader } from './approved-price.reader';
import {
  OperatorGrantPriceListAuthority,
  PRICE_LIST_AUTHORITY,
} from './price-list-authority';
import { PriceListController } from './price-list.controller';
import { PriceListService } from './price-list.service';
import { SchoolOfferController } from './school-offer.controller';
import { SchoolOfferService } from './school-offer.service';

/**
 * Mounted by AppModule; all six routes are catalogued disabled (BM-244). The
 * billing reader is exported for the activation and billing owners.
 */
@Module({
  imports: [SupabaseModule, PrismaModule],
  controllers: [PriceListController, SchoolOfferController],
  providers: [
    {
      provide: PRICE_LIST_AUTHORITY,
      useClass: OperatorGrantPriceListAuthority,
    },
    ApprovedPriceReader,
    PriceListService,
    SchoolOfferService,
  ],
  exports: [ApprovedPriceReader],
})
export class PlatformPricingModule {}
