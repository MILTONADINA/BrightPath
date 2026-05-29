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
    AssetsController,
    AssetsAssignmentsController,
    AssetCategoriesController,
  ],
  providers: [AssetsService, AssetCategoriesService, AssetsReadsService],
  exports: [AssetsService],
})
export class AssetsModule {}
