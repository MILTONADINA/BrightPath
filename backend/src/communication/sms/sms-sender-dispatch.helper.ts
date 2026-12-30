import type { Logger } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import type { EntitlementsService } from '../../entitlements/entitlements.service';
import type { SmsRecipient } from './sms-recipients.service';
import { authorizeSmsDispatch } from './sms-dispatch-governance.helper';
import type { SmsDispatchContext } from './sms-dispatch-governance.helper';
import { logSmsBroadcast } from './sms-sender-records.helper';
import { dispatchThroughAdapter } from './sms-provider-adapter';
import type { AfricasTalkingClient } from './sms-provider-adapter';
import {
  channelPracticeOn,
  PracticeSmsAdapter,
  SMS_PRACTICE_SETTING,
} from '../channel-practice.helper';
import { sendSmsThroughProvider } from './sms-sender-provider-send.helper';
import { isExplicitDevelopmentOrTest } from '../../common/runtime-environment';
import type { CommunicationProviderAdmissionService } from '../communication-provider-admission.service';
import { refuseUnadmittedSmsChannel } from './sms-channel-admission.helper';
import type { DependentProcessingGate } from '../../privacy-rights/dependent-processing-gate.helper';
import { gateSmsRecipient } from './sms-privacy-gate.helper';
import type { SendSmsResult } from './sms-sender-types.helper';
import type { DirectSmsDispatch } from './sms-budget-lock.helper';

export interface SmsSenderDispatchDeps {
  readonly prisma: PrismaService;
  readonly logger: Logger;
  readonly africastalking: AfricasTalkingClient | null;
  readonly admission: CommunicationProviderAdmissionService;
  readonly privacyGate: DependentProcessingGate;
  readonly entitlements: EntitlementsService;
}

/**
 * SmsSenderService.dispatch and logSms, moved unchanged apart from the receiver:
 * channel admission, then dispatch governance, then the per-recipient privacy
 * gate immediately before each provider send.
 */
export async function dispatchDirectSms(
  deps: SmsSenderDispatchDeps,
  d: DirectSmsDispatch<SmsRecipient, SmsDispatchContext>,
): Promise<SendSmsResult[]> {
  const { recipients, message, senderId, tenantId, state } = d;
  const { dispatchContext, organizationId } = d;
  // FR-015 / US-75.5: exact-channel provider-operation admission.
  const refused = await refuseUnadmittedSmsChannel(
    deps.admission,
    Boolean(deps.africastalking),
    recipients.length,
    { tenantId, organizationId, actorId: dispatchContext?.actorId },
  );
  if (refused) return refused;
  const authorization = await authorizeSmsDispatch(
    deps.prisma,
    tenantId,
    recipients.length,
    dispatchContext,
    Boolean(deps.africastalking && !isExplicitDevelopmentOrTest()),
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
      deps.privacyGate,
      tenantId,
      recipient,
    );
    if (skipped) {
      results.push(skipped);
      continue;
    }
    try {
      if (deps.africastalking) {
        state.effected = true;
        results.push(
          await sendSmsThroughProvider(
            deps.prisma,
            deps.logger,
            deps.africastalking,
            {
              tenantId,
              phone: recipient.phone,
              message,
              from: senderId || process.env.AFRICASTALKING_SENDER_ID,
            },
          ),
        );
        continue;
      }

      if (channelPracticeOn(process.env, SMS_PRACTICE_SETTING)) {
        const practised = await dispatchThroughAdapter(
          deps.prisma,
          new PracticeSmsAdapter(),
          { tenantId, phone: recipient.phone, message },
        );
        results.push({ success: false, error: practised.statusText });
        if (tenantId)
          await logSms(deps, tenantId, recipient.phone, message, 'failed');
        continue;
      }

      if (!devSimAllowed) {
        deps.logger.error(
          'SMS provider not configured — refusing to simulate delivery in production',
        );
        results.push({ success: false, error: 'SMS_NOT_CONFIGURED' });
        if (tenantId)
          await logSms(deps, tenantId, recipient.phone, message, 'failed');
        continue;
      }

      state.effected = true;
      deps.logger.log('[MOCK] (dev) SMS delivery simulated');
      results.push({
        success: true,
        messageId: `mock-${Date.now()}`,
        error: undefined,
      });
      if (tenantId)
        await logSms(deps, tenantId, recipient.phone, message, 'sent');
    } catch {
      const errorMessage = 'SMS delivery failed';
      deps.logger.error('SMS delivery failed; provider detail suppressed');
      results.push({ success: false, error: errorMessage });

      if (tenantId)
        await logSms(deps, tenantId, recipient.phone, message, 'failed');
    }
  }

  const sentCount = results.filter((r) => r.success).length;
  if (!governed && tenantId && sentCount > 0)
    await deps.entitlements.incrementUsage(tenantId, 'sms_sent', sentCount);

  return results;
}

async function logSms(
  deps: SmsSenderDispatchDeps,
  tenantId: string,
  _recipient: string,
  message: string,
  status: 'sent' | 'failed',
  _error?: string,
  providerAccepted = false,
): Promise<void> {
  await logSmsBroadcast(deps.prisma, deps.logger, {
    tenantId,
    message,
    status,
    providerAccepted,
  });
}
