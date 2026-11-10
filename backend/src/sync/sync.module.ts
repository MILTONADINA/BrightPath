import { Module } from '@nestjs/common';
import { SyncOfflineController } from './sync-offline.controller';
import { SyncOperationController } from './sync-operation.controller';
import { SyncController } from './sync.controller';
import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncPullCursorService } from './sync-pull-cursor.service';
import { PrismaService } from '../prisma/prisma.service';
import { SyncConflictReadController } from './sync-conflict-read.controller';
import { SyncConflictReadService } from './sync-conflict-read.service';
import { SyncRetainedReportController } from './sync-retained-report.controller';
import { SyncRetainedReportService } from './sync-retained-report.service';
import { SyncConflictResolutionService } from './sync-conflict-resolution.service';
import { SyncOperationStatusService } from './sync-operation-status.service';

@Module({
  // SyncOperationController and SyncOfflineController are listed before
  // SyncController so their specific routes (POST /sync/operations,
  // /sync/offline-pack) register before the POST /sync/:table refusal, which
  // would otherwise shadow them. All share @Controller('sync').
  controllers: [
    SyncConflictReadController,
    SyncRetainedReportController,
    SyncOfflineController,
    SyncOperationController,
    SyncController,
  ],
  providers: [
    SyncHelperService,
    SyncUpsertService,
    SyncDeleteAuthzService,
    SyncOperationService,
    SyncOperationBatchService,
    SyncPullCursorService,
    SyncConflictReadService,
    SyncConflictResolutionService,
    SyncOperationStatusService,
    SyncRetainedReportService,
    PrismaService,
  ],
})
export class SyncModule {}
