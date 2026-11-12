import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EntitlementsService } from '../../entitlements/entitlements.service';
import { SmsRecipient } from './sms-recipients.service';
import { authorizeSmsDispatch } from './sms-dispatch-governance.helper';
import type { SmsDispatchContext } from './sms-dispatch-governance.helper';
import { logSmsBroadcast } from './sms-sender-records.helper';
import {
  AfricasTalkingSmsAdapter,
  dispatchThroughAdapter,
} from './sms-provider-adapter';
import type {
  AfricasTalkingClient,
  SmsProviderAdapter,
} from './sms-provider-adapter';
import { isExplicitDevelopmentOrTest } from '../../common/runtime-environment';
import { DependentProcessingGate } from '../../privacy-rights/dependent-processing-gate.helper';
import { gateSmsRecipient } from './sms-privacy-gate.helper';
import type { SendSmsResult } from './sms-sender-types.helper';
export type { SendSmsResult } from './sms-sender-types.helper';

@Injectable()
export class SmsSenderService {
  private readonly logger = new Logger(SmsSenderService.name);
  africastalking: AfricasTalkingClient | null = null;
  constructor(
    private prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
    private readonly privacyGate: DependentProcessingGate,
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

  /** The configured provider behind the adapter interface; null when none is configured. */
  outboundAdapter(): SmsProviderAdapter | null {
    return this.africastalking
      ? new AfricasTalkingSmsAdapter(this.africastalking)
      : null;
  }

  async sendSms(
    recipients: SmsRecipient[],
    message: string,
    senderId?: string,
    tenantId?: string,
    dispatchContext?: SmsDispatchContext,
  ): Promise<SendSmsResult[]> {
    // FR-022: an installed provider SDK must not open an ungoverned send path.
    const authorization = await authorizeSmsDispatch(
      this.prisma,
      tenantId,
      recipients.length,
      dispatchContext,
      Boolean(this.africastalking && !isExplicitDevelopmentOrTest()),
      message,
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
      // FR-008/FR-017 stop boundary, immediately before the provider send.
      const skipped = await gateSmsRecipient(
        this.privacyGate,
        tenantId,
        recipient,
      );
      if (skipped) {
        results.push(skipped);
        continue;
      }
      try {
        if (this.africastalking) {
          const outcome = await dispatchThroughAdapter(
            this.prisma,
            new AfricasTalkingSmsAdapter(this.africastalking),
            {
              tenantId,
              phone: recipient.phone,
              message,
              from: senderId || process.env.AFRICASTALKING_SENDER_ID,
            },
          );
          // FR-014: 'delivered' is only ever recorded from committed acceptance.
          results.push({
            success: outcome.accepted,
            messageId: outcome.providerReference,
            cost: outcome.cost,
            error: outcome.accepted
              ? undefined
              : outcome.statusText
                ? `Provider status: ${outcome.statusText}`
                : 'Provider omitted per-recipient delivery status',
          });

          if (tenantId) {
            await this.logSms(
              tenantId,
              recipient.phone,
              message,
              outcome.accepted ? 'sent' : 'failed',
              undefined,
              outcome.recorded,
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
    _recipient: string,
    message: string,
    status: 'sent' | 'failed',
    _error?: string,
    providerAccepted = false,
  ): Promise<void> {
    await logSmsBroadcast(this.prisma, this.logger, {
      tenantId,
      message,
      status,
      providerAccepted,
    });
  }
}
