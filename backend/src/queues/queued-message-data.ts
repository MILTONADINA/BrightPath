import type { SmsDispatchContext } from '../communication/sms/sms-dispatch-governance.helper';

/**
 * Feature 21 P3-34: `recipientId` is the account the message is for. The drain
 * asks the guardian hold about the person, so a changed address hides nobody.
 */
export interface QueuedEmailData {
  to: string | string[];
  subject: string;
  template: string;
  context: Record<string, unknown>;
  recipientId?: string;
  tenantId: string;
}

export interface QueuedSmsData {
  to: string | string[];
  message: string;
  recipientId?: string;
  tenantId: string;
  governance?: SmsDispatchContext;
}
