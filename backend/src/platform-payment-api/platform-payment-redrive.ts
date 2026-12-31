import { Injectable, Logger } from '@nestjs/common';
import { PlatformPaymentComposition } from './platform-payment-composition';

/** Rows per run; the rest wait for the next tick. */
export const REDRIVE_BATCH = 50;

/**
 * Feature 93 R-12: offer every paid, unsettled platform payment to settlement
 * again. It calls no provider; settlement itself decides and is exactly once.
 */
@Injectable()
export class PlatformPaymentRedrive {
  private readonly logger = new Logger(PlatformPaymentRedrive.name);

  constructor(private readonly composition: PlatformPaymentComposition) {}

  /** Counts only; no identifier reaches the caller. */
  async run(): Promise<{ offered: number; settled: number }> {
    const due =
      await this.composition.stores.reads.unsettledPaid(REDRIVE_BATCH);
    let settled = 0;
    for (const scope of due)
      try {
        if ((await this.composition.settlement.settle(scope)) === 'settled')
          settled += 1;
      } catch (error) {
        const reason = error instanceof Error ? error.message : 'unknown';
        this.logger.error(`re-drive of one payment failed: ${reason}`);
      }
    if (due.length > 0)
      this.logger.log(`re-drive offered ${due.length}, settled ${settled}`);
    return { offered: due.length, settled };
  }
}
