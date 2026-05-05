import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SmsSenderService, type SendSmsResult } from './sms-sender.service';
import {
  SmsRecipientsService,
  type SmsRecipient,
} from './sms-recipients.service';

export type { SendSmsResult };

@Injectable()
export class SmsService {
  constructor(
    private readonly sender: SmsSenderService,
    private readonly recipients: SmsRecipientsService,
  ) {}

  // Proxy africastalking client for spec backward compatibility
  get africastalking() {
    return this.sender.africastalking;
  }
  set africastalking(val: unknown) {
    this.sender.africastalking = val as any;
  }

  sendSms(
    recipientList: SmsRecipient[],
    message: string,
    senderId?: string,
    tenantId?: string,
  ): Promise<SendSmsResult[]> {
    return this.sender.sendSms(recipientList, message, senderId, tenantId);
  }

  async sendBulkSms(
    recipientType: 'all_parents' | 'class' | 'grade_level' | 'custom',
    message: string,
    tenantId: string,
    filterIds?: string[],
  ): Promise<{ sent: number; failed: number }> {
    let recipientList: SmsRecipient[] = [];

    switch (recipientType) {
      case 'all_parents':
        recipientList = await this.recipients.getAllParentPhones(tenantId);
        break;
      case 'class':
        if (filterIds && filterIds.length > 0) {
          recipientList = await this.recipients.getClassParentPhones(
            tenantId,
            filterIds[0],
          );
        }
        break;
      case 'grade_level':
        if (filterIds && filterIds.length > 0) {
          recipientList = await this.recipients.getGradeLevelParentPhones(
            tenantId,
            filterIds[0],
          );
        }
        break;
      case 'custom':
        break;
    }

    const results = await this.sender.sendSms(
      recipientList,
      message,
      undefined,
      tenantId,
    );

    return {
      sent: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
    };
  }
}
