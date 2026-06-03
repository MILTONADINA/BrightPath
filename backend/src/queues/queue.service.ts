import { Injectable } from '@nestjs/common';
import { PgQueueService } from './pg-queue.service';

/**
 * Queue Service — canonical enqueue facade injected across the app.
 *
 * Postgres-backed (see PgQueueService); BullMQ/Redis has been removed. The
 * class name is preserved as the DI token so every existing consumer that
 * injects `QueueService` and calls sendEmail / generateReportCard /
 * generateBulkReportCards / sendSMS / sendBulkSMS / processImport /
 * getQueueStatus / getAllQueueStatuses keeps working unchanged. Enqueue
 * methods now return a `{ id: string }` handle instead of a BullMQ Job.
 */
@Injectable()
export class QueueService extends PgQueueService {}
