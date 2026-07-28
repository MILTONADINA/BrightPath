import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EntitlementsService } from '../../entitlements/entitlements.service';
import { SmsRecipient } from './sms-recipients.service';

export interface SendSmsResult {
  success: boolean;
  messageId?: string;
  cost?: string;
  error?: string;
}

interface AfricasTalkingRecipient {
  number?: string;
  status?: string;
  messageId?: string;
  cost?: string;
}
interface AfricasTalkingClient {
  SMS: {
    send: (options: {
      to: string[];
      message: string;
      from?: string;
    }) => Promise<{
      SMSMessageData: {
        Message: string;
        Recipients?: AfricasTalkingRecipient[];
      };
    }>;
  };
}

@Injectable()
export class SmsSenderService {
  private readonly logger = new Logger(SmsSenderService.name);
  africastalking: AfricasTalkingClient | null = null;

  constructor(
    private prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
  ) {
    if (
      process.env.AFRICASTALKING_API_KEY &&
      process.env.AFRICASTALKING_USERNAME
    ) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-unsafe-assignment
      const AfricasTalking = require('africastalking');
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      this.africastalking = AfricasTalking({
        apiKey: process.env.AFRICASTALKING_API_KEY,
        username: process.env.AFRICASTALKING_USERNAME,
      }) as AfricasTalkingClient;
    }
  }

  async sendSms(
    recipients: SmsRecipient[],
    message: string,
    senderId?: string,
    tenantId?: string,
  ): Promise<SendSmsResult[]> {
    const results: SendSmsResult[] = [];

    const devSimAllowed = process.env.NODE_ENV !== 'production';

    for (const recipient of recipients) {
      try {
        if (this.africastalking) {
          const sms = this.africastalking.SMS;
          const result = await sms.send({
            to: [recipient.phone],
            message,
            from: senderId || process.env.AFRICASTALKING_SENDER_ID,
          });

          // Read the provider's per-recipient status/cost rather than assuming
          // success. Africa's Talking marks queued deliveries "Success".
          const providerRecipient = result.SMSMessageData.Recipients?.find(
            (r) => r.number === recipient.phone,
          );
          // Missing provider output is not proof of a send (no billing/logging).
          const delivered = providerRecipient?.status === 'Success';

          results.push({
            success: delivered,
            messageId:
              providerRecipient?.messageId ?? result.SMSMessageData.Message,
            cost: providerRecipient?.cost,
            error: delivered
              ? undefined
              : providerRecipient?.status
                ? `Provider status: ${providerRecipient.status}`
                : 'Provider omitted per-recipient delivery status',
          });

          if (tenantId) {
            await this.logSms(
              tenantId,
              recipient.phone,
              message,
              delivered ? 'sent' : 'failed',
            );
          }
          continue;
        }

        if (!devSimAllowed) {
          // FAIL-CLOSED: in production a missing provider means nothing was
          // sent. Never fabricate success or a delivered broadcast_log row.
          this.logger.error(
            'SMS provider not configured — refusing to simulate delivery in production',
          );
          results.push({ success: false, error: 'SMS_NOT_CONFIGURED' });
          if (tenantId) {
            await this.logSms(
              tenantId,
              recipient.phone,
              message,
              'failed',
              'SMS_NOT_CONFIGURED',
            );
          }
          continue;
        }

        // Dev-only simulation, explicitly gated behind NODE_ENV !== production.
        this.logger.log(
          `[MOCK] (dev) Sending SMS to ${recipient.phone}: ${message.substring(0, 50)}...`,
        );
        results.push({
          success: true,
          messageId: `mock-${Date.now()}`,
          error: undefined,
        });
        if (tenantId) {
          await this.logSms(tenantId, recipient.phone, message, 'sent');
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown error';
        this.logger.error(
          `Failed to send SMS to ${recipient.phone?.replace(/\d(?=\d{4})/g, '*')}:`,
          error,
        );
        // envelope: intentional 200 — per-recipient outcome inside a bulk
        // send result; partial failure is data, not an HTTP error.
        results.push({ success: false, error: errorMessage });

        if (tenantId) {
          await this.logSms(
            tenantId,
            recipient.phone,
            message,
            'failed',
            errorMessage,
          );
        }
      }
    }

    // Server-authoritative metering: bump sms_sent by the count actually sent so
    // a direct/non-portal caller is metered too. Best-effort (swallows its own).
    const sentCount = results.filter((r) => r.success).length;
    if (tenantId && sentCount > 0)
      await this.entitlements.incrementUsage(tenantId, 'sms_sent', sentCount);

    return results;
  }

  private async logSms(
    tenantId: string,
    recipient: string,
    message: string,
    status: 'sent' | 'failed',
    _error?: string,
  ) {
    try {
      await this.prisma.broadcast_logs.create({
        data: {
          tenant_id: tenantId,
          broadcast_type: 'sms',
          subject: 'SMS Notification',
          content: message,
          recipient_count: 1,
          sent_count: status === 'sent' ? 1 : 0,
          delivered_count: status === 'sent' ? 1 : 0,
          channels: ['sms'],
          // NULL avoids the former all-zero UUID FK failure and lost audit log.
          initiated_by: null,
          sent_at: new Date(),
        },
      });
    } catch {
      this.logger.warn(
        `Failed to log SMS to broadcast_logs: ${'unknown error'}`,
      );
    }
  }
}
