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
import { TypedOperationIntakeController } from './typed-operation-intake.controller';
import { TypedOperationIntakeService } from './typed-operation-intake.service';
import { TypedOperationRegistry } from './typed-operation-intake.helper';
import { ReleaseControlModule } from '../release-control/release-control.module';
import { OfflineEnvelopeAdmissionHelper } from '../offline/offline-envelope-admission.helper';

@Module({
  // ReleaseDisableStateService (emergency disable) feeds the PROFILE fact of
  // the typed-operation intake (feature 39 FR-009).
  imports: [ReleaseControlModule],
  // TypedOperationIntakeController (POST /sync/operations) is listed before
  // SyncController for the same shadowing reason as below.
  // SyncOfflineController and SyncRecordController are listed before
  // SyncController so their more specific routes (POST /sync/offline-pack,
  // /sync/record/:table) register before POST /sync/:table (prevents
  // route shadowing). All three share @Controller('sync').
  controllers: [
    SyncConflictReadController,
    NativeOfflineJourneysController,
    SyncOfflineController,
    SyncRecordController,
    TypedOperationIntakeController,
    SyncController,
  ],
  providers: [
    SyncHelperService,
    SyncUpsertService,
    SyncDeleteAuthzService,
    SyncConflictReadService,
    NativeOfflineJourneysHelper,
    TypedOperationRegistry,
    TypedOperationIntakeService,
    OfflineEnvelopeAdmissionHelper,
    PrismaService,
  ],
  // Journey modules register their typed handlers into the (empty) registry.
  exports: [TypedOperationRegistry],
})
export class SyncModule {}
