import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue, Job } from 'bullmq';
import { QUEUE_NAMES } from './queue.constants';

/**
 * Queue Service - Facade for adding jobs to queues
 */
@Injectable()
export class QueueService {
  private readonly logger = new Logger(QueueService.name);

  constructor(
    @InjectQueue(QUEUE_NAMES.EMAIL) private emailQueue: Queue,
    @InjectQueue(QUEUE_NAMES.REPORT) private reportQueue: Queue,
    @InjectQueue(QUEUE_NAMES.SMS) private smsQueue: Queue,
    @InjectQueue(QUEUE_NAMES.IMPORT) private importQueue: Queue,
  ) {}

  // ==================== Email Queue ====================

  async sendEmail(data: {
    to: string | string[];
    subject: string;
    template: string;
    context: Record<string, any>;
    tenantId: string;
  }): Promise<Job> {
    this.logger.log(`Adding email job: ${data.subject}`);
    return this.emailQueue.add('send-email', data, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
    });
  }

  // ==================== Report Queue ====================

  async generateReportCard(data: {
    studentId: string;
    termId: string;
    tenantId: string;
  }): Promise<Job> {
    this.logger.log(
      `Adding report card generation job for student: ${data.studentId}`,
    );
    return this.reportQueue.add('generate-report-card', data, {
      attempts: 2,
    });
  }

  async generateBulkReportCards(data: {
    classId: string;
    termId: string;
    tenantId: string;
    userId?: string;
  }): Promise<Job> {
    this.logger.log(
      `Adding bulk report card generation for class: ${data.classId}`,
    );
    return this.reportQueue.add('generate-bulk-reports', data, {
      attempts: 2,
    });
  }

  // ==================== SMS Queue ====================

  async sendSMS(data: {
    to: string | string[];
    message: string;
    tenantId: string;
  }): Promise<Job> {
    this.logger.log(
      `Adding SMS job to ${Array.isArray(data.to) ? data.to.length : 1} recipient(s)`,
    );
    return this.smsQueue.add('send-sms', data, {
      attempts: 3,
      backoff: {
        type: 'fixed',
        delay: 5000,
      },
    });
  }

  async sendBulkSMS(data: {
    recipients: Array<{ phone: string; message: string }>;
    tenantId: string;
  }): Promise<Job> {
    this.logger.log(
      `Adding bulk SMS job for ${data.recipients.length} recipients`,
    );
    return this.smsQueue.add('send-bulk-sms', data, {
      attempts: 2,
    });
  }

  // ==================== Import Queue ====================

  async processImport(data: {
    fileUrl: string;
    entityType: 'students' | 'staff' | 'grades';
    tenantId: string;
    userId: string;
  }): Promise<Job> {
    this.logger.log(`Adding import job for ${data.entityType}`);
    return this.importQueue.add('process-import', data, {
      attempts: 1, // Don't retry imports
    });
  }

  // ==================== Queue Monitoring ====================

  async getQueueStatus(queueName: keyof typeof QUEUE_NAMES): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  }> {
    const queue = this.getQueue(queueName);
    const [waiting, active, completed, failed] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
    ]);

    return { waiting, active, completed, failed };
  }

  async getAllQueueStatuses() {
    const statuses = await Promise.all(
      Object.keys(QUEUE_NAMES).map(async (key) => {
        const status = await this.getQueueStatus(
          key as keyof typeof QUEUE_NAMES,
        );
        return { queue: key, ...status };
      }),
    );
    return statuses;
  }

  private getQueue(queueName: keyof typeof QUEUE_NAMES): Queue {
    const queues = {
      EMAIL: this.emailQueue,
      REPORT: this.reportQueue,
      SMS: this.smsQueue,
      IMPORT: this.importQueue,
    };
    return queues[queueName];
  }
}
