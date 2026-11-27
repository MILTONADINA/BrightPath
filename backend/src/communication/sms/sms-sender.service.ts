import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EntitlementsService } from '../../entitlements/entitlements.service';
import { SmsRecipient } from './sms-recipients.service';
import { authorizeSmsDispatch } from './sms-dispatch-governance.helper';
import type { SmsDispatchContext } from './sms-dispatch-governance.helper';
import { logSmsBroadcast } from './sms-sender-records.helper';
import {
  AfricasTalkingSmsAdapter,
  createAfricasTalkingClientFromEnv,
} from './sms-provider-adapter';
import { sendSmsThroughProvider } from './sms-sender-provider-send.helper';
import type {
  AfricasTalkingClient,
  SmsProviderAdapter,
} from './sms-provider-adapter';
import { isExplicitDevelopmentOrTest } from '../../common/runtime-environment';
import { admitSms, SmsProviderGate } from './sms-provider-decision-gate.helper';
import { CommunicationProviderAdmissionService } from '../communication-provider-admission.service';
import { refuseUnadmittedSmsChannel } from './sms-channel-admission.helper';
import { DependentProcessingGate } from '../../privacy-rights/dependent-processing-gate.helper';
import { gateSmsRecipient } from './sms-privacy-gate.helper';
import type { SendSmsResult } from './sms-sender-types.helper';
export type { SendSmsResult } from './sms-sender-types.helper';
import {
  withSmsBudgetLock,
  type DirectSmsDispatch,
  type SmsEffectState,
} from './sms-budget-lock.helper';

@Injectable()
export class SmsSenderService {
  private readonly logger = new Logger(SmsSenderService.name);
  africastalking: AfricasTalkingClient | null =
    createAfricasTalkingClientFromEnv();
  private readonly admission: CommunicationProviderAdmissionService;
  constructor(
    private prisma: PrismaService,
    private readonly entitlements: EntitlementsService,
    private readonly privacyGate: DependentProcessingGate,
    private readonly gate?: SmsProviderGate,
    @Optional() admission?: CommunicationProviderAdmissionService,
  ) {
    // FR-015: fail-closed even where a module has not registered the service.
    this.admission = admission ?? new CommunicationProviderAdmissionService(prisma);
  }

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
    organizationId?: string | null,
  ): Promise<SendSmsResult[]> {
    // FR-022 / feature 73 FR-017: an installed provider SDK must not open an
    // ungoverned send path. Admitted before the budget lock so a refusal
    // (PROVIDER.OPERATION.NOT_ADMITTED / PROVIDER.EVIDENCE.STALE) is thrown to the
    // caller and never reported as an unavailable budget.
    await admitSms(this.gate, this.africastalking, tenantId, dispatchContext);
    const state: SmsEffectState = { effected: false };
    const args = { recipients, message, senderId, dispatchContext, organizationId, state };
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
    const { dispatchContext, organizationId } = d;
    // FR-015 / US-75.5: exact-channel provider-operation admission.
    const refused = await refuseUnadmittedSmsChannel(
      this.admission,
      Boolean(this.africastalking),
      recipients.length,
      { tenantId, organizationId, actorId: dispatchContext?.actorId },
    );
    if (refused) return refused;
    const authorization = await authorizeSmsDispatch(
      this.prisma,
      tenantId,
      recipients.length,
      dispatchContext,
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
          state.effected = true;
          results.push(
            await sendSmsThroughProvider(this.prisma, this.logger, this.africastalking, {
              tenantId,
              phone: recipient.phone,
              message,
              from: senderId || process.env.AFRICASTALKING_SENDER_ID,
            }),
          );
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

        state.effected = true;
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
