import { Injectable, Logger } from '@nestjs/common';

/**
 * Mock Queue Service - Used when Redis is disabled
 * Provides the same interface as QueueService but logs jobs instead of queueing them
 */
@Injectable()
export class MockQueueService {
  private readonly logger = new Logger('MockQueueService');

  constructor() {
    this.logger.warn(
      'Using MockQueueService - Redis/BullMQ is disabled. Jobs will be logged but not processed.',
    );
  }

  // ==================== Email Queue ====================

  async sendEmail(data: {
    to: string | string[];
    subject: string;
    template: string;
    context: Record<string, unknown>;
    tenantId: string;
  }): Promise<{ id: string }> {
    this.logger.log(
      `[MOCK] Email job queued: ${data.subject} to ${Array.isArray(data.to) ? data.to.join(', ') : data.to}`,
    );
    await Promise.resolve();
    return { id: `mock-email-${Date.now()}` };
  }

  // ==================== Report Queue ====================

  async generateReportCard(data: {
    studentId: string;
    termId: string;
    tenantId: string;
  }): Promise<{ id: string }> {
    this.logger.log(
      `[MOCK] Report card job queued for student: ${data.studentId}`,
    );
    await Promise.resolve();
    return { id: `mock-report-${Date.now()}` };
  }

  async generateBulkReportCards(data: {
    classId: string;
    termId: string;
    tenantId: string;
    userId?: string;
  }): Promise<{ id: string }> {
    this.logger.log(
      `[MOCK] Bulk report cards job queued for class: ${data.classId}`,
    );
    await Promise.resolve();
    return { id: `mock-bulk-report-${Date.now()}` };
  }

  // ==================== SMS Queue ====================

  async sendSMS(data: {
    to: string | string[];
    message: string;
    tenantId: string;
  }): Promise<{ id: string }> {
    this.logger.log(
      `[MOCK] SMS job queued to ${Array.isArray(data.to) ? data.to.length : 1} recipient(s)`,
    );
    await Promise.resolve();
    return { id: `mock-sms-${Date.now()}` };
  }

  async sendBulkSMS(data: {
    recipients: Array<{ phone: string; message: string }>;
    tenantId: string;
  }): Promise<{ id: string }> {
    this.logger.log(
      `[MOCK] Bulk SMS job queued for ${data.recipients.length} recipients`,
    );
    await Promise.resolve();
    return { id: `mock-bulk-sms-${Date.now()}` };
  }

  // ==================== Import Queue ====================

  async processImport(data: {
    fileUrl: string;
    entityType: 'students' | 'staff' | 'grades';
    tenantId: string;
    userId: string;
  }): Promise<{ id: string }> {
    this.logger.log(`[MOCK] Import job queued for ${data.entityType}`);
    await Promise.resolve();
    return { id: `mock-import-${Date.now()}` };
  }

  // ==================== Queue Monitoring ====================

  async getQueueStatus(_queueName: string): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  }> {
    await Promise.resolve();
    return { waiting: 0, active: 0, completed: 0, failed: 0 };
  }

  async getAllQueueStatuses(): Promise<
    Array<{
      queue: string;
      waiting: number;
      active: number;
      completed: number;
      failed: number;
    }>
  > {
    await Promise.resolve();
    return [
      { queue: 'EMAIL', waiting: 0, active: 0, completed: 0, failed: 0 },
      { queue: 'REPORT', waiting: 0, active: 0, completed: 0, failed: 0 },
      { queue: 'SMS', waiting: 0, active: 0, completed: 0, failed: 0 },
      { queue: 'IMPORT', waiting: 0, active: 0, completed: 0, failed: 0 },
    ];
  }
}
