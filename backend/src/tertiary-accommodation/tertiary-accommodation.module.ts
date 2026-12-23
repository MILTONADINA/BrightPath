import { Module } from '@nestjs/common';
import { familyControllersInBuild } from '../common/department-family-release.helper';
import { FinanceCollectionModule } from '../finance-collection/finance-collection.module';
import { PrismaModule } from '../prisma/prisma.module';
import { TertiaryAccommodationChargeController } from './tertiary-accommodation-charge.controller';
import { TertiaryAccommodationChargeService } from './tertiary-accommodation-charge.service';
import { TertiaryAccommodationGuard } from './tertiary-accommodation.guard';
import {
  DenyAllTertiaryAccommodationGrants,
  TertiaryAccommodationGrants,
} from './tertiary-accommodation.grants';
import { TertiaryAllocationsService } from './tertiary-allocations.service';
import { TertiaryHostelAllocationsController } from './tertiary-hostel-allocations.controller';
import { TertiaryHostelRoomsController } from './tertiary-hostel-rooms.controller';
import { TertiaryHostelRoomsService } from './tertiary-hostel-rooms.service';
import { TertiaryHostelsController } from './tertiary-hostels.controller';
import { TertiaryHostelsService } from './tertiary-hostels.service';
import { TertiaryResidencyService } from './tertiary-residency.service';

/**
 * Feature 06 FR-018: tertiary accommodation belongs to the boarding family
 * (BP-DEPT-BOARDING-001), so a release-restricted runtime registers none of
 * these controllers.
 */
export const TERTIARY_ACCOMMODATION_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-BOARDING-001',
  [
    TertiaryHostelsController,
    TertiaryHostelRoomsController,
    TertiaryHostelAllocationsController,
    TertiaryAccommodationChargeController,
  ],
);

@Module({
  imports: [PrismaModule, FinanceCollectionModule],
  controllers: [...TERTIARY_ACCOMMODATION_CONTROLLERS],
  providers: [
    TertiaryAccommodationGuard,
    {
      provide: TertiaryAccommodationGrants,
      useClass: DenyAllTertiaryAccommodationGrants,
    },
    TertiaryHostelsService,
    TertiaryHostelRoomsService,
    TertiaryAllocationsService,
    TertiaryResidencyService,
    TertiaryAccommodationChargeService,
  ],
})
export class TertiaryAccommodationModule {}
