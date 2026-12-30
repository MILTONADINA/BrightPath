import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import type {
  SmsProviderAdapter,
  SmsProviderOutcome,
} from './sms/sms-provider-adapter';

/**
 * Feature 09 FR-021/FR-022: practice stand-ins for SMS, WhatsApp and push. They
 * open no socket, hold no credential and never report a send, an acceptance or
 * a delivery.
 */
export const PRACTICE_ONLY_NOT_SENT = 'PRACTICE_ONLY_NOT_SENT';
export const SMS_PRACTICE_SETTING = 'SMS_PRACTICE_ADAPTER';
export const WHATSAPP_PRACTICE_SETTING = 'WHATSAPP_PRACTICE_ADAPTER';
export const PUSH_PRACTICE_SETTING = 'PUSH_PRACTICE_ADAPTER';

/** BOTH a runtime that is not release restricted and the exact value `true`. */
export function channelPracticeOn(
  env: Readonly<Record<string, string | undefined>>,
  setting: string,
): boolean {
  return !isReleaseRestrictedRuntime(env) && env[setting] === 'true';
}

/** Never accepts, so no provider-acceptance evidence can be committed. */
export class PracticeSmsAdapter implements SmsProviderAdapter {
  readonly provider = 'practice';

  send(): Promise<SmsProviderOutcome> {
    return Promise.resolve({
      accepted: false,
      providerReference: 'practice-not-sent',
      statusText: PRACTICE_ONLY_NOT_SENT,
    });
  }
}
