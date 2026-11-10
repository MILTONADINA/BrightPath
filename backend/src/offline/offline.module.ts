import { Module } from '@nestjs/common';
import { OfflineController } from './offline.controller';
import { OfflinePacksService } from './offline-packs.service';
import { OfflinePreloadController } from './offline-preload.controller';
import { OfflinePreloadService } from './offline-preload.service';
import { OfflinePreloadDatasetService } from './offline-preload-dataset.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [OfflineController, OfflinePreloadController],
  providers: [
    OfflinePacksService,
    OfflinePreloadService,
    OfflinePreloadDatasetService,
    PrismaService,
  ],
})
export class OfflineModule {}
