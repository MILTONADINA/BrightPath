import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SmsRecipient } from './sms-recipients.service';

export interface SendSmsResult {
  success: boolean;
  messageId?: string;
  cost?: string;
  error?: string;
}

interface AfricasTalkingClient {
  SMS: {
    send: (options: {
      to: string[];
      message: string;
      from?: string;
    }) => Promise<{ SMSMessageData: { Message: string } }>;
  };
}

@Injectable()
export class SmsSenderService {
  private readonly logger = new Logger(SmsSenderService.name);
  africastalking: AfricasTalkingClient | null = null;

  constructor(private prisma: PrismaService) {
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

    for (const recipient of recipients) {
      try {
        if (this.africastalking) {
          const sms = this.africastalking.SMS;
          const result = await sms.send({
            to: [recipient.phone],
            message,
            from: senderId || process.env.AFRICASTALKING_SENDER_ID,
          });

          results.push({
            success: true,
            messageId: result.SMSMessageData.Message,
            cost: 'Real Cost',
          });
        } else {
          this.logger.log(
            `[MOCK] Sending SMS to ${recipient.phone}: ${message.substring(0, 50)}...`,
          );
          results.push({
            success: true,
            messageId: `mock-${Date.now()}-${Math.random()}`,
            cost: '0.50 KES',
          });
        }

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
          initiated_by: '00000000-0000-0000-0000-000000000000',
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
