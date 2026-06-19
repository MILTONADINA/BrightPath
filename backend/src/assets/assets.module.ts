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
    AssetsController,
    AssetsAssignmentsController,
  ],
  providers: [
    AssetsService,
    AssetCategoriesService,
    AssetsReadsService,
    AssetInventoryService,
    AssetsStoresService,
  ],
  exports: [AssetsService],
})
export class AssetsModule {}
