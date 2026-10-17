import { BadRequestException, Injectable } from '@nestjs/common';
import { SmsSenderService, type SendSmsResult } from './sms-sender.service';
import {
  SmsRecipientsService,
  type SmsRecipient,
} from './sms-recipients.service';
import type { SmsBroadcastIntent } from './sms-broadcast-intent';
import type { SmsDispatchContext } from './sms-dispatch-governance.helper';

export type { SendSmsResult };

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
    return this.sender.sendSms(
      recipientList,
      message,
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
      message,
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
