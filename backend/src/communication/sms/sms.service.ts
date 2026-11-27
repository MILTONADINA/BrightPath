import { BadRequestException, Injectable } from '@nestjs/common';
import { SmsSenderService, type SendSmsResult } from './sms-sender.service';
import type { SmsRecipient } from './sms-recipients.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { SmsDispatchContext } from './sms-dispatch-governance.helper';
import { sanitizeRichContent } from '../../common/rich-content-allowlist.helper';
import {
  SMS_PREVIEW_SENSITIVE_DETAIL,
  findSensitivePreviewCategories,
} from '../communication-preview-minimisation.helper';

export type { SendSmsResult };

/**
 * BP-COMMS-SMS-DISCLOSURE-001 (FR-017): an SMS body is its own lock-screen
 * preview, so sensitive school detail is refused before any provider effect.
 * The OTP ceremony is exempt: its code is the message by design and it is
 * dispatched with actorKind 'otp'. The refusal names categories, never text.
 */
function assertSmsPreviewMinimised(
  message: string,
  dispatchContext?: SmsDispatchContext,
): void {
  if (dispatchContext?.actorKind === 'otp') return;
  const categories = findSensitivePreviewCategories(message);
  if (categories.length > 0) {
    throw new BadRequestException({
      code: SMS_PREVIEW_SENSITIVE_DETAIL,
      message:
        'The SMS contains sensitive school detail. Use an approved minimal template.',
      categories,
    });
  }
}

@Injectable()
export class SmsService {
  constructor(private readonly sender: SmsSenderService) {}

  // Proxy africastalking client for spec backward compatibility
  get africastalking(): SmsSenderService['africastalking'] {
    return this.sender.africastalking;
  }
  set africastalking(val: SmsSenderService['africastalking']) {
    this.sender.africastalking = val;
  }

  async sendSms(
    recipientList: SmsRecipient[],
    message: string,
    senderId?: string,
    tenantId?: string,
    dispatchContext?: SmsDispatchContext,
  ): Promise<SendSmsResult[]> {
    // FR-023: no route-originated send reaches the provider outside the outbox.
    if (dispatchContext?.actorKind === 'route') {
      return this.refuseRouteDirectSend();
    }
    const body = sanitizeRichContent(message, 'sms');
    assertSmsPreviewMinimised(body, dispatchContext);
    return this.sender.sendSms(
      recipientList,
      body,
      senderId,
      tenantId,
      dispatchContext,
    );
  }

  /**
   * features/feature-09 FR-023 + FR-015. The legacy bulk path resolved guardians from
   * guardian links (class, grade level, every parent) and called the provider
   * directly, outside the durable outbox, with no message purpose, no
   * relationship-resolved audience and no segment reservation. Its request names no
   * purpose, school or learner, so its audience cannot be relationship-resolved and
   * it is refused deny-by-default before any recipient is materialised or any
   * provider effect. Bulk SMS is accepted only through POST /communication/outbox
   * (relationship-resolved audience, segment reservation under the budget row lock).
   */
  sendBulkSms(): Promise<never> {
    return Promise.reject(
      new DomainException(
        ErrorCode.SMS_BULK_OUTBOX_REQUIRED,
        'Bulk SMS is accepted only through the communication outbox.',
      ),
    );
  }

  /**
   * features/feature-09 FR-023 + FR-015: POST /sms/send names raw phone numbers, so
   * its audience has no relationship and no purpose to recheck before the effect.
   * A route-originated direct send is refused deny-by-default; the OTP ceremony and
   * durable system notifications keep sendSms, which runs under the budget row lock.
   */
  refuseRouteDirectSend(): Promise<never> {
    return Promise.reject(
      new DomainException(
        ErrorCode.SMS_DIRECT_ROUTE_SEND_REFUSED,
        'A direct SMS to raw numbers is not accepted; use the communication outbox.',
      ),
    );
  }
}
