import { BadRequestException, Injectable } from '@nestjs/common';
import { SmsSenderService, type SendSmsResult } from './sms-sender.service';
import {
  SmsRecipientsService,
  type SmsRecipient,
} from './sms-recipients.service';
import type { SmsBroadcastIntent } from './sms-broadcast-intent';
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
  constructor(
    private readonly sender: SmsSenderService,
    private readonly recipients: SmsRecipientsService,
  ) {}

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

  async sendBulkSms(
    recipientType: 'all_parents' | 'class' | 'grade_level' | 'custom',
    message: string,
    tenantId: string,
    filterIds?: string[],
    intent: SmsBroadcastIntent = 'routine',
    dispatchContext?: SmsDispatchContext,
  ): Promise<{ sent: number; failed: number }> {
    const body = sanitizeRichContent(message, 'sms');
    assertSmsPreviewMinimised(body, dispatchContext);
    let recipientList: SmsRecipient[] = [];

    switch (recipientType) {
      case 'all_parents':
        recipientList = await this.recipients.getAllParentPhones(
          tenantId,
          intent,
        );
        break;
      case 'class':
        // Fan out across EVERY selected class, not just the first id.
        for (const id of filterIds ?? []) {
          recipientList.push(
            ...(await this.recipients.getClassParentPhones(
              tenantId,
              id,
              intent,
            )),
          );
        }
        break;
      case 'grade_level':
        for (const id of filterIds ?? []) {
          recipientList.push(
            ...(await this.recipients.getGradeLevelParentPhones(
              tenantId,
              id,
              intent,
            )),
          );
        }
        break;
      case 'custom':
        // R63: no field carries a custom recipient list, so this branch would
        // silently send to nobody and report success. Fail loudly instead.
        throw new BadRequestException(
          'custom recipient lists are not supported by this endpoint',
        );
    }

    const results = await this.sender.sendSms(
      recipientList,
      body,
      undefined,
      tenantId,
      dispatchContext,
    );

    return {
      sent: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
    };
  }
}
