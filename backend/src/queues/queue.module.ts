import { Global, Module, forwardRef } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { QueueService } from './queue.service';
import { PgQueueService } from './pg-queue.service';
import { JobDrainService } from './job-drain.service';
import { JobReaperService } from './job-reaper.service';
import { JobQueueController } from './job-queue.controller';
import { QueueStatusController } from './queue-status.controller';
import { QueueStatusService } from './queue-status.service';
import { JobResultController } from './job-result.controller';
import { JobResultService } from './job-result.service';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { EmailProcessor } from './processors/email.processor';
import { ReportProcessor } from './processors/report.processor';
import { SmsProcessor } from './processors/sms.processor';
import { ImportProcessor } from './processors/import.processor';
import { EmailModule } from '../communication/email/email.module';
import { SmsModule } from '../communication/sms/sms.module';
import { ReportCardsModule } from '../academic/report-cards/report-cards.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ProvisioningCleanupService } from './provisioning-cleanup.service';
import { ProvisioningAttemptReconciliationService } from './provisioning-attempt-reconciliation.service';
import { ImportModule } from '../import/import.module';
import { DurableLeaseService } from './durable-lease/durable-lease.service';
import { WebhookProcessor } from './processors/webhook.processor';
import { WebhookOutboxService } from './webhook-outbox.service';
import { WebhookRetentionService } from './webhook-retention.service';
import { ProviderWebhookDeliveryService } from './provider-webhook-delivery.service';
import { ProviderWebhookDeliveryController } from './provider-webhook-delivery.controller';
import { ProviderSandboxRecorderService } from './provider-sandbox-recorder.service';
import { ProviderSandboxRecordsController } from './provider-sandbox-records.controller';
import { WebhookCronController } from './webhook-cron.controller';
import { WebhookAdmissionGuard } from '../integrations/webhook-admission.guard';
import { WebhookCapabilityGuard } from '../integrations/webhook-capability.guard';
import { SecurityContentModule } from '../common/security-content/security-content.module';
import { CronOperationAdmissionGuard } from '../common/guards/cron-operation-admission.guard';
import { WorkflowFilesOfflineJobsController } from './workflow-files-offline-jobs.controller';
import { JobMaintenanceCronController } from './job-maintenance-cron.controller';
import { JobSchedulePolicyService } from './job-schedule-policy.service';
import { JobScheduleTickService } from './job-schedule-tick.service';
import { JobRetentionPurgeService } from './job-retention-purge.service';
import { RequestTelemetryRetention } from '../platform-performance/request-telemetry.retention';
import { JobEffectReconcileService } from './job-effect-reconcile.service';
import { TenancyLifecycleModule } from '../tenancy-lifecycle/tenancy-lifecycle.module';
import { QueuedIntentAuthorityGate } from './queued-intent-authority.helper';

/**
 * Queue Module — durable Postgres-backed job queue (no Redis/BullMQ).
 *
 * `QueueService` (a thin subclass of `PgQueueService`) is the canonical enqueue
 * facade injected across the app and writes jobs to the `job_queue` table.
 * `JobDrainService` claims and dispatches those rows to the four processors,
 * triggered out-of-band by `JobQueueController` (POST /internal/jobs/drain).
 */
@Global()
@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    EmailModule,
    SmsModule,
    forwardRef(() => ReportCardsModule),
    ImportModule,
    SecurityContentModule,
    // FR-003: AuthorityGenerationService (exported by TenancyLifecycleModule)
    // stamps and re-checks queued principal intents. forwardRef keeps the
    // graph acyclic-safe; tenancy-lifecycle never imports QueueModule.
    forwardRef(() => TenancyLifecycleModule),
  ],
  controllers: [
    JobQueueController,
    QueueStatusController,
    JobResultController,
    WorkflowFilesOfflineJobsController,
    JobMaintenanceCronController,
    ProviderWebhookDeliveryController,
    ProviderSandboxRecordsController,
    WebhookCronController,
  ],
  providers: [
    PgQueueService,
    QueueService,
    JobDrainService,
    JobReaperService,
    QueueStatusService,
    JobResultService,
    CronSecretGuard,
    CronOperationAdmissionGuard,
    JobSchedulePolicyService,
    JobScheduleTickService,
    JobRetentionPurgeService,
    RequestTelemetryRetention,
    JobEffectReconcileService,
    EmailProcessor,
    ReportProcessor,
    SmsProcessor,
    ImportProcessor,
    ProvisioningCleanupService,
    ProvisioningAttemptReconciliationService,
    // Feature 15 FR-005: generic fenced lease on job_queue (additive).
    DurableLeaseService,
    WebhookProcessor,
    WebhookOutboxService,
    WebhookRetentionService,
    ProviderWebhookDeliveryService,
    ProviderSandboxRecorderService,
    WebhookAdmissionGuard,
    WebhookCapabilityGuard,
    QueuedIntentAuthorityGate,
  ],
  exports: [
    QueueService,
    PgQueueService,
    JobDrainService,
    DurableLeaseService,
    WebhookOutboxService,
    WebhookRetentionService,
    JobEffectReconcileService,
  ],
})
export class QueueModule {
  /**
   * Retained for backwards compatibility: `app.module.ts` imports the queue
   * via `QueueModule.forRoot()`. There is no longer any Redis branching — the
   * Postgres queue is always active — so this simply returns the module.
   */
  static forRoot() {
    return { module: QueueModule };
  }
}
