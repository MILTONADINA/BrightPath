import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EntitlementsService } from '../../entitlements/entitlements.service';
import { SmsRecipient } from './sms-recipients.service';
import { authorizeSmsDispatch } from './sms-dispatch-governance.helper';
import type { SmsDispatchContext } from './sms-dispatch-governance.helper';
import { logSmsBroadcast } from './sms-sender-records.helper';
import {
  AfricasTalkingSmsAdapter,
  createAfricasTalkingClientFromEnv,
  dispatchThroughAdapter,
} from './sms-provider-adapter';
import type {
  AfricasTalkingClient,
  SmsProviderAdapter,
} from './sms-provider-adapter';
import { isExplicitDevelopmentOrTest } from '../../common/runtime-environment';
import {
  withSmsBudgetLock,
  type DirectSmsDispatch,
  type SmsEffectState,
} from './sms-budget-lock.helper';
export interface SendSmsResult {
  success: boolean;
  messageId?: string;
  cost?: string;
  error?: string;
}

@Injectable()
export class SmsSenderService {
  private readonly logger = new Logger(SmsSenderService.name);
  africastalking: AfricasTalkingClient | null =
    createAfricasTalkingClientFromEnv();
  constructor(
    private prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
  ) {}

  /** The configured provider behind the adapter interface; null when none is configured. */
  outboundAdapter(): SmsProviderAdapter | null {
    return this.africastalking
      ? new AfricasTalkingSmsAdapter(this.africastalking)
      : null;
  }

  /** FR-023: a tenant's direct send runs under its budget row lock (sms-budget-lock.helper.ts). */
  async sendSms(
    recipients: SmsRecipient[],
    message: string,
    senderId?: string,
    tenantId?: string,
    dispatchContext?: SmsDispatchContext,
  ): Promise<SendSmsResult[]> {
    const state: SmsEffectState = { effected: false };
    const args = { recipients, message, senderId, dispatchContext, state };
    if (!tenantId) return this.dispatch({ ...args, budgetClient: this.prisma });
    return withSmsBudgetLock<SendSmsResult[]>(
      this.prisma,
      tenantId,
      state,
      (error) => recipients.map(() => ({ success: false, error })),
      (tx) => this.dispatch({ ...args, tenantId, budgetClient: tx }),
    );
  }

  private async dispatch(
    d: DirectSmsDispatch<SmsRecipient, SmsDispatchContext>,
  ): Promise<SendSmsResult[]> {
    const { recipients, message, senderId, tenantId, state } = d;
    // FR-022: an installed provider SDK must not open an ungoverned send path.
    const authorization = await authorizeSmsDispatch(
      this.prisma,
      tenantId,
      recipients.length,
      d.dispatchContext,
      Boolean(this.africastalking && !isExplicitDevelopmentOrTest()),
      message,
      d.budgetClient,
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
          state.effected = true;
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

        state.effected = true;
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
