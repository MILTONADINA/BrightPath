import { Injectable, Logger } from '@nestjs/common';
import { PlatformPaymentError } from '../platform-payments/platform-payment-helper';
import { PlatformPaymentComposition } from './platform-payment-composition';
import { platformPaymentRefusal } from './platform-payment-refusal.helper';

/**
 * Refusals a redelivery cannot change. They get the same acknowledgement as an
 * accepted event, so a sender never learns which check refused it.
 */
const FINAL_REFUSALS: ReadonlySet<string> = new Set([
  'PLATFORM_PAYMENT_UNVERIFIED',
  'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
  'PLATFORM_PAYMENT_REPLAY_CONFLICT',
  'PLATFORM_PAYMENT_CALLBACK_UNCORRELATED',
]);

@Injectable()
export class PlatformPaymentCallbackService {
  private readonly logger = new Logger(PlatformPaymentCallbackService.name);

  constructor(private readonly composition: PlatformPaymentComposition) {}

  async receive(
    providerId: 'mpesa' | 'stripe',
    raw: Buffer,
    signature?: string,
    correlation?: string,
  ) {
    let unsettled = false;
    try {
      const row = await this.composition.service.callback(
        providerId,
        raw,
        signature,
        correlation,
      );
      unsettled = row?.settlement === 'unsettled';
    } catch (error) {
      const code =
        error instanceof PlatformPaymentError ? error.code : 'UNEXPECTED';
      // The code only: never the body, signature or correlation.
      this.logger.warn(`platform ${providerId} callback not applied: ${code}`);
      if (code === 'PROVIDER_NOT_CONFIGURED')
        throw platformPaymentRefusal(code);
      if (!FINAL_REFUSALS.has(code))
        throw platformPaymentRefusal('PLATFORM_PAYMENT_CALLBACK_RETRY');
    }
    // R-9: the money is journalled; a redelivery tries settlement again.
    if (unsettled)
      throw platformPaymentRefusal('PLATFORM_PAYMENT_CALLBACK_RETRY');
    return { received: true };
  }
}
