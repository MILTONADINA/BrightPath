import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { QueueJob } from './queue-job.interface';
import { SmsService } from '../../communication/sms/sms.service';
import { maskPhone, scrubPhoneNumbers } from '../../common/pii-mask.util';
import type { SmsDispatchContext } from '../../communication/sms/sms-dispatch-governance.helper';

/** Job data types for type safety */
interface SendSmsData {
  to: string | string[];
  message: string;
  tenantId: string;
  governance?: SmsDispatchContext;
}

interface SendBulkSmsData {
  recipients: Array<{ phone: string; message: string }>;
  tenantId: string;
  governance?: SmsDispatchContext;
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

    const args: Parameters<SmsService['sendSms']> = [
      recipients,
      data.message,
      undefined,
      data.tenantId,
    ];
    if (data.governance) args.push(data.governance);
    const results = await this.smsService.sendSms(...args);

    // Feature 83 FR-017: a recipient stopped by the dependent-processing gate
    // is a deliberate skip, never a failure; counting it would retry the job
    // and re-send to every other recipient.
    const failures = results.filter((r) => !r.success && !r.skipped);
    if (failures.length > 0) {
      // INV-SEC-005: this Error is logged by process() and persisted on the
      // job row, so scrub the provider text — Africa's Talking echoes the
      // destination MSISDN back in its per-recipient error strings.
      const errorMessages = scrubPhoneNumbers(
        failures.map((f) => f.error).join('; '),
      );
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
    // R76: capture the FAILED recipients so a partial batch does not drop them
    // with only scattered warn logs. A whole-job retry would re-send to the
    // already-delivered majority, so instead we emit ONE structured, alertable
    // error record identifying exactly who to re-send to (manual/targeted
    // follow-up).
    //
    // INV-SEC-005: the identification is by MASKED phone plus the recipient's
    // INDEX in the job payload — never the raw MSISDN. A parent/guardian phone
    // number is their mobile-money handle and OTP destination; copying it into
    // a structured error log ships it to the aggregator, outside the tenant's
    // data boundary. Nothing is lost operationally: the durable job_queue row
    // still holds the full recipient list, and `index` addresses it exactly.
    const failedRecipients: Array<{
      index: number;
      phone: string;
      error: string;
    }> = [];

    // Process in batches of 10
    const batchSize = 10;
    for (let i = 0; i < data.recipients.length; i += batchSize) {
      const batch = data.recipients.slice(i, i + batchSize);

      const results = await Promise.allSettled(
        batch.map(async (recipient) => {
          const args: Parameters<SmsService['sendSms']> = [
            [{ phone: recipient.phone }],
            recipient.message,
            undefined,
            data.tenantId,
          ];
          if (data.governance) args.push(data.governance);
          const smsResults = await this.smsService.sendSms(...args);

          const failed = smsResults.find((r) => !r.success && !r.skipped);
          if (failed) {
            throw new Error(failed.error || 'Send failed');
          }
        }),
      );

      results.forEach((result, idx) => {
        if (result.status === 'fulfilled') {
          sent++;
        } else {
          failed++;
          failedRecipients.push({
            index: i + idx,
            phone: maskPhone(batch[idx].phone),
            // Provider errors echo the destination number back, so scrub the
            // message too rather than trusting it.
            error: scrubPhoneNumbers(String(result.reason)),
          });
        }
      });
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

    // R76: a PARTIAL failure — surface the exact failed recipients as one
    // structured error record (Loki/monitoring can alert + the payload indexes
    // are captured for a targeted re-send) rather than losing them to
    // per-recipient warns that no one queries. INV-SEC-005: masked, never raw.
    if (failedRecipients.length > 0) {
      this.logger.error(
        JSON.stringify({
          message: 'BULK_SMS_PARTIAL_FAILURE',
          tenantId: data.tenantId,
          sent,
          failed,
          failedRecipients,
        }),
      );
    }

    return { sent, failed };
  }
}
