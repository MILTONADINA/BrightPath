import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from './queue.constants';
import type { SmsDispatchContext } from '../communication/sms/sms-dispatch-governance.helper';

/** Lightweight handle returned by every enqueue method (NOT a BullMQ Job). */
export interface JobHandle {
  id: string;
}

/** Per-queue status snapshot. */
export interface QueueStatus {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
}

/**
 * Postgres-backed queue facade. Drop-in replacement for the BullMQ QueueService:
 * exposes the same enqueue/monitor surface, but every job is a durable
 * `job_queue` row drained by JobDrainService. No Redis.
 */
@Injectable()
export class PgQueueService {
  private readonly logger = new Logger(PgQueueService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ==================== Email Queue ====================

  async sendEmail(data: {
    to: string | string[];
    subject: string;
    template: string;
    context: Record<string, unknown>;
    tenantId: string;
  }): Promise<JobHandle> {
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
    );
  }

  // ==================== Report Queue ====================

  async generateReportCard(data: {
    studentId: string;
    termId: string;
    tenantId: string;
  }): Promise<JobHandle> {
    this.logger.log(`Adding report card job for student: ${data.studentId}`);
    return this.enqueue(
      QUEUE_NAMES.REPORT,
      'generate-report-card',
      data,
      2,
      data.tenantId,
    );
  }

  async generateBulkReportCards(data: {
    classId: string;
    termId: string;
    tenantId: string;
    userId?: string;
  }): Promise<JobHandle> {
    this.logger.log(`Adding bulk report job for class: ${data.classId}`);
    return this.enqueue(
      QUEUE_NAMES.REPORT,
      'generate-bulk-reports',
      data,
      2,
      data.tenantId,
    );
  }

  // ==================== SMS Queue ====================

  async sendSMS(data: {
    to: string | string[];
    message: string;
    tenantId: string;
    governance?: SmsDispatchContext;
  }): Promise<JobHandle> {
    this.logger.log(
      `Adding SMS job to ${Array.isArray(data.to) ? data.to.length : 1} recipient(s)`,
    );
    return this.enqueue(QUEUE_NAMES.SMS, 'send-sms', data, 3, data.tenantId);
  }

  async sendBulkSMS(data: {
    recipients: Array<{ phone: string; message: string }>;
    tenantId: string;
    governance?: SmsDispatchContext;
  }): Promise<JobHandle> {
    this.logger.log(
      `Adding bulk SMS job for ${data.recipients.length} recipients`,
    );
    return this.enqueue(
      QUEUE_NAMES.SMS,
      'send-bulk-sms',
      data,
      2,
      data.tenantId,
    );
  }

  // ==================== Import Queue ====================

  async processImport(data: {
    fileUrl: string;
    entityType: 'students' | 'staff' | 'grades';
    tenantId: string;
    userId: string;
  }): Promise<JobHandle> {
    this.logger.log(`Adding import job for ${data.entityType}`);
    // Imports are not retried (max_attempts = 1), mirroring the old BullMQ config.
    return this.enqueue(
      QUEUE_NAMES.IMPORT,
      'process-import',
      data,
      1,
      data.tenantId,
    );
  }

  // ==================== Queue Monitoring ====================

  async getQueueStatus(
    queueName: keyof typeof QUEUE_NAMES,
  ): Promise<QueueStatus> {
    const queue = QUEUE_NAMES[queueName];
    const rows = await this.prisma.job_queue.groupBy({
      by: ['status'],
      where: { queue },
      _count: { _all: true },
    });
    const counts = new Map(rows.map((r) => [r.status, r._count._all]));
    return this.toStatus((s) => counts.get(s) ?? 0);
  }

  async getAllQueueStatuses(): Promise<Array<{ queue: string } & QueueStatus>> {
    // prisma-scan-allow-unbounded: ONE grouped query bounded by QUEUE_NAMES x status
    const rows = await this.prisma.job_queue.groupBy({
      by: ['queue', 'status'],
      _count: { _all: true },
    });
    const at = (q: string, s: string) =>
      rows.find((r) => r.queue === q && r.status === s)?._count._all ?? 0;
    return Object.entries(QUEUE_NAMES).map(([k, q]) => ({
      queue: k,
      ...this.toStatus((s) => at(q, s)),
    }));
  }

  private toStatus(count: (status: string) => number): QueueStatus {
    return {
      waiting: count('pending'),
      active: count('processing'),
      completed: count('completed'),
      failed: count('failed'),
    };
  }

  // ==================== Internal ====================

  private async enqueue(
    queue: string,
    name: string,
    payload: unknown,
    maxAttempts: number,
    tenantId?: string,
  ): Promise<JobHandle> {
    const row = await this.prisma.job_queue.create({
      data: {
        queue,
        name,
        payload: payload as Prisma.InputJsonValue,
        max_attempts: maxAttempts,
        tenant_id: this.toUuidOrNull(tenantId),
      },
      select: { id: true },
    });
    return { id: row.id };
  }

  /** tenant_id is a uuid column; coerce empty/invalid strings to null. */
  private toUuidOrNull(value?: string): string | null {
    if (!value) return null;
    const uuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuid.test(value) ? value : null;
  }
}
