import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { QueueJob } from './queue-job.interface';
import { SmsService } from '../../communication/sms/sms.service';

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

/**
 * SMS Queue Processor
 * Handles SMS sending. Invoked by JobDrainService with a job shim
 * `{ name, data }` for each drained `job_queue` row of queue 'sms'.
 */
@Injectable()
export class SmsProcessor {
  private readonly logger = new Logger(SmsProcessor.name);

  constructor(private readonly smsService: SmsService) {}

  async process(job: QueueJob): Promise<unknown> {
    this.logger.log(`Processing SMS job ${String(job.id)}: ${job.name}`);

    try {
      switch (job.name) {
        case 'send-sms':
          return await this.sendSMS(job.data as SendSmsData);
        case 'send-bulk-sms':
          return await this.sendBulkSMS(job.data as SendBulkSmsData);
        default:
          throw new InternalServerErrorException(
            `Unknown job type: ${job.name}`,
          );
      }
    } catch (error) {
      this.logger.error(`SMS job ${String(job.id)} failed:`, error);
      throw error; // Re-throw so JobDrainService can retry / fail the job
    }
  }

  private async sendSMS(data: SendSmsData): Promise<void> {
    const phones = Array.isArray(data.to) ? data.to : [data.to];
    const recipients = phones.map((phone) => ({ phone }));

    this.logger.log(`Sending SMS to ${phones.length} recipient(s)`);

    const results = await this.smsService.sendSms(
      recipients,
      data.message,
      undefined,
      data.tenantId,
    );

    const failures = results.filter((r) => !r.success);
    if (failures.length > 0) {
      const errorMessages = failures.map((f) => f.error).join('; ');
      throw new Error(
        `SMS delivery failed for ${failures.length}/${results.length} recipients: ${errorMessages}`,
      );
    }

    this.logger.log(`SMS sent successfully to ${results.length} recipient(s)`);
  }

  private async sendBulkSMS(data: SendBulkSmsData): Promise<{
    sent: number;
    failed: number;
  }> {
    this.logger.log(`Sending bulk SMS to ${data.recipients.length} recipients`);

    let sent = 0;
    let failed = 0;

    // Process in batches of 10
    const batchSize = 10;
    for (let i = 0; i < data.recipients.length; i += batchSize) {
      const batch = data.recipients.slice(i, i + batchSize);

      const results = await Promise.allSettled(
        batch.map(async (recipient) => {
          const smsResults = await this.smsService.sendSms(
            [{ phone: recipient.phone }],
            recipient.message,
            undefined,
            data.tenantId,
          );

          if (smsResults.some((r) => !r.success)) {
            throw new Error(
              smsResults.find((r) => !r.success)?.error || 'Send failed',
            );
          }
        }),
      );

      for (const result of results) {
        if (result.status === 'fulfilled') {
          sent++;
        } else {
          failed++;
          this.logger.warn(`Bulk SMS recipient failed: ${result.reason}`);
        }
      }
    }

    this.logger.log(`Bulk SMS complete: ${sent} sent, ${failed} failed`);

    // If every recipient failed (e.g. the provider is fully down), throw so the
    // durable job retries instead of being marked 'completed'. A partial batch
    // returns its counts (re-running would re-send to already-delivered ones).
    if (sent === 0 && failed > 0) {
      throw new Error(
        `Bulk SMS delivery failed for all ${failed} recipient(s)`,
      );
    }

    return { sent, failed };
  }
}
