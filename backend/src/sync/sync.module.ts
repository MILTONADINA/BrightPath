import { Module } from '@nestjs/common';
import { SyncOfflineController } from './sync-offline.controller';
import { SyncRecordController } from './sync-record.controller';
import { SyncController } from './sync.controller';
import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { PrismaService } from '../prisma/prisma.service';
import { SyncConflictReadController } from './sync-conflict-read.controller';
import { SyncConflictReadService } from './sync-conflict-read.service';
import { NativeOfflineJourneysController } from './native-offline-journeys.controller';
import { NativeOfflineJourneysHelper } from './native-offline-journeys.helper';

@Module({
  // SyncOfflineController and SyncRecordController are listed before
  // SyncController so their more specific routes (POST /sync/offline-pack,
  // /sync/record/:table) register before POST /sync/:table (prevents
  // route shadowing). All three share @Controller('sync').
  controllers: [
    SyncConflictReadController,
    NativeOfflineJourneysController,
    SyncOfflineController,
    SyncRecordController,
    SyncController,
  ],
  providers: [
    SyncHelperService,
    SyncUpsertService,
    SyncDeleteAuthzService,
    SyncConflictReadService,
    NativeOfflineJourneysHelper,
    PrismaService,
  ],
})
export class SyncModule {}
