import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { QUEUE_NAMES } from '../queue.constants';
import { PrismaService } from '../../prisma/prisma.service';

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

  async process(job: Job): Promise<any> {
    this.logger.log(`Processing SMS job ${job.id}: ${job.name}`);

    try {
      switch (job.name) {
        case 'send-sms':
          return await this.sendSMS(job.data);
        case 'send-bulk-sms':
          return await this.sendBulkSMS(job.data);
        default:
          throw new Error(`Unknown job type: ${job.name}`);
      }
    } catch (error) {
      this.logger.error(`SMS job ${job.id} failed:`, error);
      throw error;
    }
  }

  private async sendSMS(data: {
    to: string | string[];
    message: string;
    tenantId: string;
  }): Promise<void> {
    this.logger.log(`Sending SMS to ${data.to}`);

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

    this.logger.log(`SMS sent and logged for ${data.to}`);
  }

  private async sendBulkSMS(data: {
    recipients: Array<{ phone: string; message: string }>;
    tenantId: string;
  }): Promise<{ sent: number; failed: number }> {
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
            // We reuse sendSMS but skip double logging?
            // Or log individually? sendSMS logs individually.
            // But sendBulkSMS might want one big log?
            // For now, let's just log individually via sendSMS call
            // Logic in sendSMS includes logging.
            // We can just call a simpler helper if we want agg log.
            // But re-using sendSMS is fine for now, gives detailed logs.
            // Wait, sendSMS creates 'broadcast_logs'.
            // If we send 1000 SMS, we create 1000 logs.
            // Maybe acceptable for now.
            await this.sendSMS({
              to: recipient.phone,
              message: recipient.message,
              tenantId: data.tenantId,
            });
            sent++;
          } catch (error) {
            failed++;
          }
        }),
      );
    }

    // Optional: aggregated log
    // await this.prisma.broadcast_logs.create({...})

    this.logger.log(`Bulk SMS complete: ${sent} sent, ${failed} failed`);
    return { sent, failed };
  }
}
