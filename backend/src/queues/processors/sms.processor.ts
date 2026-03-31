import { Processor, WorkerHost } from '@nestjs/bullmq';
import { InternalServerErrorException, Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { QUEUE_NAMES } from '../queue.constants';
import { PrismaService } from '../../prisma/prisma.service';

/** Job data types for type safety */
interface SendSmsData {
  to: string | string[];
  message: string;
  tenantId: string;
}

interface SendBulkSmsData {
  recipients: Array<{ phone: string; message: string }>;
  tenantId: string;
}

type SmsJobData = SendSmsData | SendBulkSmsData;

/**
 * SMS Queue Processor
 * Handles SMS sending asynchronously
 */
@Processor(QUEUE_NAMES.SMS)
export class SmsProcessor extends WorkerHost {
  private readonly logger = new Logger(SmsProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<SmsJobData>): Promise<unknown> {
    this.logger.log(`Processing SMS job ${String(job.id)}: ${job.name}`);

    try {
      switch (job.name) {
        case 'send-sms':
          return await this.sendSMS(job.data as SendSmsData);
        case 'send-bulk-sms':
          return await this.sendBulkSMS(job.data as SendBulkSmsData);
        default:
          throw new InternalServerErrorException(`Unknown job type: ${job.name}`);
      }
    } catch (error) {
      this.logger.error(`SMS job ${String(job.id)} failed:`, error);
      throw error;
    }
  }

  private async sendSMS(data: SendSmsData): Promise<void> {
    this.logger.log(`Sending SMS to ${String(data.to)}`);

    // Simulate Sending
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Log to DB
    const recipientCount = Array.isArray(data.to) ? data.to.length : 1;
    await this.prisma.broadcast_logs.create({
      data: {
        tenant_id: data.tenantId,
        broadcast_type: 'sms',
        subject: 'SMS Notification',
        content: data.message,
        recipient_count: recipientCount,
        sent_count: recipientCount,
        delivered_count: recipientCount,
        initiated_by: '00000000-0000-0000-0000-000000000000',
        sent_at: new Date(),
        channels: ['sms'],
      },
    });

    this.logger.log(`SMS sent and logged for ${String(data.to)}`);
  }

  private async sendBulkSMS(data: SendBulkSmsData): Promise<{
    sent: number;
    failed: number;
  }> {
    this.logger.log(`Sending bulk SMS to ${data.recipients.length} recipients`);

    let sent = 0;
    let failed = 0;

    // Process in batches
    const batchSize = 10;
    for (let i = 0; i < data.recipients.length; i += batchSize) {
      const batch = data.recipients.slice(i, i + batchSize);

      await Promise.allSettled(
        batch.map(async (recipient) => {
          try {
            await this.sendSMS({
              to: recipient.phone,
              message: recipient.message,
              tenantId: data.tenantId,
            });
            sent++;
          } catch {
            failed++;
          }
        }),
      );
    }

    this.logger.log(`Bulk SMS complete: ${sent} sent, ${failed} failed`);
    return { sent, failed };
  }
}
