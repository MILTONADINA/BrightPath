import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EntitlementsService } from '../../entitlements/entitlements.service';
import { SmsRecipient } from './sms-recipients.service';
import { authorizeSmsDispatch } from './sms-dispatch-governance.helper';
import type { SmsDispatchContext } from './sms-dispatch-governance.helper';
import { isExplicitDevelopmentOrTest } from '../../common/runtime-environment';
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
    dispatchContext?: SmsDispatchContext,
  ): Promise<SendSmsResult[]> {
    // FR-022 (BP-COMMS-PROVIDER-CHANNEL-001): an installed provider SDK must not
    // open an ungoverned send path. Once a provider client is present outside
    // development/test, every send needs a governance context, even when the
    // caller supplied no tenant.
    const authorization = await authorizeSmsDispatch(
      this.prisma,
      tenantId,
      recipients.length,
      dispatchContext,
      Boolean(this.africastalking && !isExplicitDevelopmentOrTest()),
    );
    if (authorization.error) {
      return recipients.map(() => ({
        success: false,
        error: authorization.error,
      }));
    }
    const governed = authorization.governed;
    const results: SendSmsResult[] = [];
    const devSimAllowed = isExplicitDevelopmentOrTest();

    for (const recipient of recipients) {
      try {
        if (this.africastalking) {
          const sms = this.africastalking.SMS;
          const result = await sms.send({
            to: [recipient.phone],
            message,
            from: senderId || process.env.AFRICASTALKING_SENDER_ID,
          });

          const providerRecipient = result.SMSMessageData.Recipients?.find(
            (r) => r.number === recipient.phone,
          );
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

        this.logger.log('[MOCK] (dev) SMS delivery simulated');
        results.push({
          success: true,
          messageId: `mock-${Date.now()}`,
          error: undefined,
        });
        if (tenantId) {
          await this.logSms(tenantId, recipient.phone, message, 'sent');
        }
      } catch {
        const errorMessage = 'SMS delivery failed';
        this.logger.error('SMS delivery failed; provider detail suppressed');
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

    const sentCount = results.filter((r) => r.success).length;
    if (!governed && tenantId && sentCount > 0)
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
