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
import { NativeOfflineJourneysController } from './native-offline-journeys.controller';
import { NativeOfflineJourneysHelper } from './native-offline-journeys.helper';
import { TypedOperationIntakeController } from './typed-operation-intake.controller';
import { TypedOperationIntakeService } from './typed-operation-intake.service';
import { TypedOperationRegistry } from './typed-operation-intake.helper';
import { ReleaseControlModule } from '../release-control/release-control.module';
import { OfflineEnvelopeAdmissionHelper } from '../offline/offline-envelope-admission.helper';

import { SyncRetainedReportController } from './sync-retained-report.controller';
import { RetentionRuleController } from './retention-rule.controller';
import { SyncRetainedReportService } from './sync-retained-report.service';
import { SyncRetainedReportAccessService } from './sync-retained-report-access.service';
import { RetentionRuleService } from './retention-rule.service';
import { RetainedReportDataGuard } from './retained-report-data.guard';
import { SyncConflictResolutionService } from './sync-conflict-resolution.service';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { SyncRepairAdvisoryController } from './sync-repair-advisory.controller';
import { SyncRepairAdvisoryService } from './sync-repair-advisory.service';
import { SyncDatasetPreloadController } from './sync-dataset-preload.controller';
import { SyncDatasetPreloadService } from './sync-dataset-preload.service';
import { SyncAuthorizationLeaseService } from './sync-authorization-lease.service';
import { SyncLeaseTokenService } from './sync-lease-token.service';
import { SyncRecordController } from './sync-record.controller';
import { RetainedReportAudit } from './retained-report-audit.port';
import { AuditService } from '../audit/audit.service';

@Module({
  // ReleaseDisableStateService (emergency disable) feeds the PROFILE fact of
  // the typed-operation intake (feature 39 FR-009).
  imports: [ReleaseControlModule],
  // Every controller with a specific single-segment POST under /sync
  // (/sync/operations, /sync/intents, /sync/offline-pack, /sync/record/:table)
  // is listed before SyncController so its route registers before the
  // POST /sync/:table refusal, which would otherwise shadow it. All share the
  // 'sync' prefix.
  controllers: [
    SyncConflictReadController,
    NativeOfflineJourneysController,
    SyncRetainedReportController,
    RetentionRuleController,
    SyncRepairAdvisoryController,
    SyncDatasetPreloadController,
    SyncOfflineController,
    // Legacy Flutter record routes: profile-denied, kept until Flutter
    // migrates to generated intents (feature 57 migration step 4).
    SyncRecordController,
    TypedOperationIntakeController,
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
    NativeOfflineJourneysHelper,
    TypedOperationRegistry,
    TypedOperationIntakeService,
    OfflineEnvelopeAdmissionHelper,
    SyncConflictResolutionService,
    SyncOperationStatusService,
    SyncRepairAdvisoryService,
    SyncRetainedReportService,
    SyncRetainedReportAccessService,
    RetentionRuleService,
    { provide: RetainedReportAudit, useExisting: AuditService },
    RetainedReportDataGuard,
    SyncDatasetPreloadService,
    SyncAuthorizationLeaseService,
    SyncLeaseTokenService,
    PrismaService,
  ],
  // Journey modules register their typed handlers into the (empty) registry.
  exports: [TypedOperationRegistry],
})
export class SyncModule {}
