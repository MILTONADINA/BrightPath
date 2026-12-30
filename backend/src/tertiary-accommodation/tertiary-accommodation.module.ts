import { Module } from '@nestjs/common';
import { FinanceCollectionModule } from '../finance-collection/finance-collection.module';
import { PrismaModule } from '../prisma/prisma.module';
import { TertiaryAccommodationChargeController } from './tertiary-accommodation-charge.controller';
import { TertiaryAccommodationChargeService } from './tertiary-accommodation-charge.service';
import { TertiaryAccommodationGuard } from './tertiary-accommodation.guard';
import {
  StoredTertiaryAccommodationGrants,
  TertiaryAccommodationGrants,
} from './tertiary-accommodation.grants';
import { TertiaryAccommodationOptionsService } from './tertiary-accommodation-options.service';
import { TertiaryAllocationsService } from './tertiary-allocations.service';
import { TertiaryHostelAllocationsController } from './tertiary-hostel-allocations.controller';
import { TertiaryHostelRoomsController } from './tertiary-hostel-rooms.controller';
import { TertiaryHostelRoomsService } from './tertiary-hostel-rooms.service';
import { TertiaryHostelsController } from './tertiary-hostels.controller';
import { TertiaryHostelsService } from './tertiary-hostels.service';
import { TertiaryResidencyService } from './tertiary-residency.service';

/**
 * Feature 06 FR-018: every binding here is catalogued, so every build routes it
 * (feature 13 FR-003). None is admitted: a release-restricted runtime refuses
 * each until a signed manifest admits its operation id.
 */
export const TERTIARY_ACCOMMODATION_CONTROLLERS = [
  TertiaryHostelsController,
  TertiaryHostelRoomsController,
  TertiaryHostelAllocationsController,
  TertiaryAccommodationChargeController,
];

@Module({
  imports: [PrismaModule, FinanceCollectionModule],
  controllers: [...TERTIARY_ACCOMMODATION_CONTROLLERS],
  providers: [
    TertiaryAccommodationGuard,
    {
      provide: TertiaryAccommodationGrants,
      useClass: StoredTertiaryAccommodationGrants,
    },
    TertiaryHostelsService,
    TertiaryAccommodationOptionsService,
    TertiaryHostelRoomsService,
    TertiaryAllocationsService,
    TertiaryResidencyService,
    TertiaryAccommodationChargeService,
  ],
})
export class TertiaryAccommodationModule {}
