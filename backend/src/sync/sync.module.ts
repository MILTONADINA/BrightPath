import { Module } from '@nestjs/common';
import { SyncOfflineController } from './sync-offline.controller';
import { SyncController } from './sync.controller';
import { SyncHelperService } from './sync-helper.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  // SyncOfflineController listed first so POST /sync/offline-pack
  // is registered before POST /sync/:table (prevents route shadowing).
  controllers: [SyncOfflineController, SyncController],
  providers: [SyncHelperService, PrismaService],
})
export class SyncModule {}
