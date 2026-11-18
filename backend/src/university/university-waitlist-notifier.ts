import { Injectable } from '@nestjs/common';

/**
 * Adapter interface for telling a learner about a waitlist offer. No live
 * provider is bound: the default reports the notification as not delivered, so
 * the offer stays pending and the remaining positions are untouched. A provider
 * adapter binds here once a messaging rail is approved.
 */
export abstract class TertiaryWaitlistNotifier {
  /** Resolves true only when the learner was actually notified. */
  abstract notify(offer: {
    offeringId: string;
    studentId: string;
    expiresAt: string;
  }): Promise<boolean>;
}

@Injectable()
export class UndeliveredTertiaryWaitlistNotifier extends TertiaryWaitlistNotifier {
  notify(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
