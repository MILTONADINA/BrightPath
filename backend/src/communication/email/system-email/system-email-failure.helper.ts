import type { EmailResult } from '../email.service';
import type { SystemEmailIssuanceStore } from './system-email-issuance.store';

/** A classified refusal or exhausted pre-send retry, never a timeout/unknown. */
export class DefinitiveSystemEmailFailure extends Error {
  constructor() {
    super('EMAIL_DELIVERY_FAILED');
  }
}

/** FAILED is the existing durable dead-letter state; it never reopens an effect. */
export async function recordDefinitiveSystemEmailFailure(
  store: Partial<Pick<SystemEmailIssuanceStore, 'recordOutcome'>>,
  effectId: string,
  error: unknown,
): Promise<EmailResult | undefined> {
  if (!(error instanceof DefinitiveSystemEmailFailure) || !store.recordOutcome)
    return undefined;
  try {
    await store.recordOutcome(effectId, 'FAILED');
    return {
      success: false,
      error: 'EMAIL_DELIVERY_FAILED',
      effectId,
      effectState: 'FAILED',
    };
  } catch {
    // A failed dead-letter write is unknown, never permission to re-send.
    return undefined;
  }
}
