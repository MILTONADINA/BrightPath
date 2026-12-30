import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from './queue.constants';
import type { SmsDispatchContext } from '../communication/sms/sms-dispatch-governance.helper';
import {
  enqueueJob,
  readAllQueueStatuses,
  readQueueStatus,
  type JobHandle,
  type QueueStatus,
  type QueueTransactionClient,
} from './pg-queue-enqueue.helper';
import {
  QueuedIntentAuthorityGate,
  toUuidOrNull,
} from './queued-intent-authority.helper';

export type { JobHandle, QueueStatus, QueueTransactionClient };

/**
 * Postgres-backed queue facade. Drop-in replacement for the BullMQ QueueService:
 * exposes the same enqueue/monitor surface, but every job is a durable
 * `job_queue` row drained by JobDrainService. No Redis.
 *
 * FR-001: every enqueue method takes an optional `tx` - the owning domain
 * transition's transaction client. Given one, the job is inserted inside that
 * transaction (`enqueueInTransaction`), so the transition and its job commit
 * or roll back together. Omit it only when the caller has no domain write.
 */
@Injectable()
export class PgQueueService {
  private readonly logger = new Logger(PgQueueService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly intentAuthority: QueuedIntentAuthorityGate,
  ) {}

  // ==================== Email Queue ====================

  async sendEmail(
    data: {
      to: string | string[];
      subject: string;
      template: string;
      context: Record<string, unknown>;
      tenantId: string;
    },
    tx?: QueueTransactionClient,
  ): Promise<JobHandle> {
    this.logger.log(`Adding email job: ${data.subject}`);
    // Payload carries { template, context } -> route to the 'send-template-email'
    // handler, which renders the template. The legacy 'send-email' handler casts
    // to a raw-html shape and DROPS template/context, producing a blank email.
    return this.enqueue(
      QUEUE_NAMES.EMAIL,
      'send-template-email',
      data,
      3,
      data.tenantId,
      tx,
    );
  }

  // ==================== Report Queue ====================

  async generateReportCard(
    data: { studentId: string; termId: string; tenantId: string },
    tx?: QueueTransactionClient,
  ): Promise<JobHandle> {
    this.logger.log(`Adding report card job for student: ${data.studentId}`);
    return this.enqueue(
      QUEUE_NAMES.REPORT,
      'generate-report-card',
      data,
      2,
      data.tenantId,
      tx,
    );
  }

  async generateBulkReportCards(
    data: {
      classId: string;
      termId: string;
      tenantId: string;
      userId?: string;
    },
    tx?: QueueTransactionClient,
  ): Promise<JobHandle> {
    this.logger.log(`Adding bulk report job for class: ${data.classId}`);
    return this.enqueue(
      QUEUE_NAMES.REPORT,
      'generate-bulk-reports',
      data,
      2,
      data.tenantId,
      tx,
    );
  }

  // ==================== SMS Queue ====================

  async sendSMS(
    data: {
      to: string | string[];
      message: string;
      tenantId: string;
      governance?: SmsDispatchContext;
    },
    tx?: QueueTransactionClient,
  ): Promise<JobHandle> {
    this.logger.log(
      `Adding SMS job to ${Array.isArray(data.to) ? data.to.length : 1} recipient(s)`,
    );
    return this.enqueue(
      QUEUE_NAMES.SMS,
      'send-sms',
      data,
      3,
      data.tenantId,
      tx,
    );
  }

  async sendBulkSMS(
    data: {
      recipients: Array<{ phone: string; message: string }>;
      tenantId: string;
      governance?: SmsDispatchContext;
    },
    tx?: QueueTransactionClient,
  ): Promise<JobHandle> {
    this.logger.log(
      `Adding bulk SMS job for ${data.recipients.length} recipients`,
    );
    return this.enqueue(
      QUEUE_NAMES.SMS,
      'send-bulk-sms',
      data,
      2,
      data.tenantId,
      tx,
    );
  }

  async processImport(
    data: {
      fileUrl: string;
      entityType: 'students' | 'staff' | 'grades';
      tenantId: string;
      userId: string;
    },
    tx?: QueueTransactionClient,
  ): Promise<JobHandle> {
    this.logger.log(`Adding import job for ${data.entityType}`);
    // Imports are not retried (max_attempts = 1), mirroring the old BullMQ config.
    return this.enqueue(
      QUEUE_NAMES.IMPORT,
      'process-import',
      data,
      1,
      data.tenantId,
      tx,
    );
  }

  // ==================== Queue Monitoring ====================

  getQueueStatus(queueName: keyof typeof QUEUE_NAMES): Promise<QueueStatus> {
    return readQueueStatus(this.prisma, queueName);
  }

  getAllQueueStatuses(): Promise<Array<{ queue: string } & QueueStatus>> {
    return readAllQueueStatuses(this.prisma);
  }

  // ==================== Internal ====================

  /** FR-003: principal-bearing payloads are stamped with the authority generation. */
  private async enqueue(
    queue: string,
    name: string,
    payload: unknown,
    maxAttempts: number,
    tenantId?: string,
    tx?: QueueTransactionClient,
  ): Promise<JobHandle> {
    // FR-003 (feature 36): stamp principal-bearing payloads with the committed
    // authority generation; FR-001: insert inside the caller's tx when given.
    const stamped = await this.intentAuthority.stampPayload(
      payload,
      toUuidOrNull(tenantId),
    );
    return enqueueJob(
      this.prisma,
      { queue, name, payload: stamped, maxAttempts, tenantId },
      tx,
    );
  }
}
