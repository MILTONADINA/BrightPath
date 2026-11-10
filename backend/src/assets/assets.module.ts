import { Module } from '@nestjs/common';
import { AssetsController } from './assets.controller';
import { AssetsAssignmentsController } from './assets-assignments.controller';
import { AssetCategoriesController } from './asset-categories.controller';
import { AssetInventoryController } from './asset-inventory.controller';
import { AssetsStoresController } from './assets-stores.controller';
import { AssetsService } from './assets.service';
import { AssetCategoriesService } from './asset-categories.service';
import { AssetsReadsService } from './assets-reads.service';
import { AssetInventoryService } from './asset-inventory.service';
import { AssetsStoresService } from './assets-stores.service';
import { AssetCustodyService } from './asset-custody.service';
import { AssetCustodyController } from './asset-custody.controller';
import { AssetOwnershipService } from './asset-ownership.service';
import { AssetOwnershipController } from './asset-ownership.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    // AssetCategoriesController and AssetInventoryController must be registered
    // before AssetsController so that GET /assets/categories and
    // GET/POST /assets/inventory match their handlers instead of being shadowed
    // by AssetsController's GET /assets/:id (ParseUUIDPipe → 400).
    AssetCategoriesController,
    AssetInventoryController,
    // AssetsStoresController must be registered before AssetsController so
    // GET/POST/PATCH /assets/stores/* match their handlers instead of being
    // shadowed by AssetsController's GET /assets/:id (ParseUUIDPipe → 400).
    AssetsStoresController,
    // FR-007: POST /assets/custody-handovers, before AssetsController's /:id routes.
    AssetCustodyController,
    // FR-008: POST /assets/ownership-transfers and its approval route.
    AssetOwnershipController,
    AssetsController,
    AssetsAssignmentsController,
  ],
  providers: [
    AssetsService,
    AssetCategoriesService,
    AssetsReadsService,
    AssetInventoryService,
    AssetsStoresService,
    AssetCustodyService,
    AssetOwnershipService,
  ],
  exports: [AssetsService],
})
export class AssetsModule {}
