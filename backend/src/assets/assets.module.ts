import { Module } from '@nestjs/common';
import { AssetsController } from './assets.controller';
import { AssetsAssignmentsController } from './assets-assignments.controller';
import { AssetCategoriesController } from './asset-categories.controller';
import { AssetsService } from './assets.service';
import { AssetCategoriesService } from './asset-categories.service';
import { AssetsReadsService } from './assets-reads.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    // AssetCategoriesController must be registered before AssetsController so
    // that GET /assets/categories matches its handler instead of being
    // shadowed by AssetsController's GET /assets/:id (ParseUUIDPipe → 400).
    AssetCategoriesController,
    AssetsController,
    AssetsAssignmentsController,
  ],
  providers: [AssetsService, AssetCategoriesService, AssetsReadsService],
  exports: [AssetsService],
})
export class AssetsModule {}
