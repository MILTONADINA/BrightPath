import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EntitlementsService } from '../../entitlements/entitlements.service';
import { SmsRecipient } from './sms-recipients.service';
import { authorizeSmsDispatch } from './sms-dispatch-governance.helper';
import type { SmsDispatchContext } from './sms-dispatch-governance.helper';
import { isExplicitDevelopmentOrTest } from '../../common/runtime-environment';
import { CommunicationProviderAdmissionService } from '../communication-provider-admission.service';
import { africasTalkingIdentity } from '../communication-provider-admission.helper';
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
  private readonly admission: CommunicationProviderAdmissionService;
  constructor(
    private prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
    @Optional() admission?: CommunicationProviderAdmissionService,
  ) {
    // FR-015: fail-closed even where a module has not registered the service.
    this.admission = admission ?? new CommunicationProviderAdmissionService(prisma);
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
    organizationId?: string | null,
  ): Promise<SendSmsResult[]> {
    // FR-015 / US-75.5: provider-operation admission for the exact SMS channel,
    // before any quota reservation or provider effect. The per-channel send
    // permission above this layer stays in force. A denial leaves every
    // recipient undelivered with the denial status; it never throws.
    if (this.africastalking) {
      const admitted = await this.admission.admit({
        tenantId,
        organizationId,
        channel: 'SMS',
        actorId: dispatchContext?.actorId,
        ...africasTalkingIdentity(process.env.AFRICASTALKING_USERNAME),
      });
      if (!admitted.admitted) {
        return recipients.map(() => ({ success: false, error: admitted.status }));
      }
    }
    const authorization = await authorizeSmsDispatch(
      this.prisma,
      tenantId,
      recipients.length,
      dispatchContext,
      Boolean(
        tenantId && !isExplicitDevelopmentOrTest() && this.africastalking,
      ),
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

          if (tenantId)
            await this.logSms(tenantId, recipient.phone, message, delivered ? 'sent' : 'failed');
          continue;
        }

        if (!devSimAllowed) {
          this.logger.error(
            'SMS provider not configured — refusing to simulate delivery in production',
          );
          results.push({ success: false, error: 'SMS_NOT_CONFIGURED' });
          if (tenantId) await this.logSms(tenantId, recipient.phone, message, 'failed');
          continue;
        }

        this.logger.log('[MOCK] (dev) SMS delivery simulated');
        results.push({
          success: true,
          messageId: `mock-${Date.now()}`,
          error: undefined,
        });
        if (tenantId) await this.logSms(tenantId, recipient.phone, message, 'sent');
      } catch {
        const errorMessage = 'SMS delivery failed';
        this.logger.error('SMS delivery failed; provider detail suppressed');
        results.push({ success: false, error: errorMessage });

        if (tenantId) await this.logSms(tenantId, recipient.phone, message, 'failed');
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
      this.logger.warn('Failed to log SMS to broadcast_logs: unknown error');
    }
  }
}
