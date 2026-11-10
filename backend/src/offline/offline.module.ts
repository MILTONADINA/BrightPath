import { Module } from '@nestjs/common';
import { OfflineController } from './offline.controller';
import { OfflinePacksService } from './offline-packs.service';
import { OfflinePreloadController } from './offline-preload.controller';
import { OfflinePreloadService } from './offline-preload.service';
import { PrismaService } from '../prisma/prisma.service';
import { OfflineBoundariesController } from './offline-boundaries.controller';
import { OfflineBoundariesHelper } from './offline-boundaries.helper';

@Module({
  controllers: [
    OfflineController,
    OfflinePreloadController,
    OfflineBoundariesController,
  ],
  providers: [
    OfflinePacksService,
    OfflinePreloadService,
    OfflineBoundariesHelper,
    PrismaService,
  ],
})
export class OfflineModule {}
